import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    FaArrowRotateLeft,
    FaArrowRotateRight,
    FaFolderOpen,
    FaImage,
    FaLock,
    FaMinus,
    FaPause,
    FaPersonWalking,
    FaPlus,
    FaRotate,
    FaXmark
} from 'react-icons/fa6';
import { decodeSkinPng } from '../lib/localSkinPng.js';
import './local-skin-viewer.css';

const iconButton = 'sx-btn sx-btn--ghost sx-btn--icon';
const models = [
    ['default', 'Klassisch'],
    ['slim', 'Schmal']
];

function FileButton({ choose, replace = false }) {
    return (
        <button type="button" className={`sx-btn sx-btn--${replace ? 'secondary' : 'primary'}`} onClick={choose}>
            <FaFolderOpen aria-hidden="true" /> {replace ? 'Andere PNG wählen' : 'PNG auswählen'}
        </button>
    );
}

function EmptyPreview({ choose, pending }) {
    return (
        <div className="sx-skin-drop">
            <svg viewBox="0 0 180 128" width="180" height="128" fill="none" aria-hidden="true">
                <ellipse cx="90" cy="99" rx="72" ry="21" stroke="#fd955e" opacity=".24" strokeDasharray="4 5" />
                <ellipse cx="90" cy="99" rx="50" ry="14" fill="#fd955e" opacity=".09" />
                <g stroke="#ff9a61" strokeLinejoin="round" strokeWidth="1.5">
                    <path d="M90 10 130 30 90 50 50 30Z" fill="#743d25" />
                    <path d="M50 30 90 50V98L50 78Z" fill="#503021" />
                    <path d="M90 50 130 30V78L90 98Z" fill="#2f211e" />
                    <path d="M70 20 110 40V88M110 20 70 40V88M50 54 90 74 130 54" opacity=".45" />
                    <path d="M21 57h12m-6-6v12m121-30h8m-4-4v8" />
                </g>
            </svg>
            <h3>{pending ? 'PNG wird geprüft …' : 'Zieh deinen Skin hierher'}</h3>
            <p>64 × 64 oder 64 × 32 Pixel · max. 2 MB</p>
            <FileButton choose={choose} />
        </div>
    );
}

function SkinPreview({ skin, choose }) {
    const canvas = useRef(null);
    const viewer = useRef(null);
    const initialModel = useRef('default');
    const [model, setModel] = useState('default');
    const [walking, setWalking] = useState(false);
    const [state, setState] = useState('loading');
    const ready = state === 'ready';
    const hint = useId();

    useEffect(() => {
        let alive = true;
        let instance;
        let observer;
        const surface = canvas.current;
        const redraw = () => {
            if (instance.renderPaused) instance.render();
        };
        const release = () => {
            observer?.disconnect();
            if (!instance) return;
            instance.controls.removeEventListener('change', redraw);
            instance.dispose();
            instance.renderer.forceContextLoss();
            viewer.current = null;
            instance = null;
        };
        const unavailable = () => {
            surface.removeEventListener('webglcontextlost', unavailable);
            release();
            if (alive) setState('fallback');
        };
        async function start() {
            try {
                const { SkinViewer, WalkingAnimation } = await import('skinview3d');
                if (!alive) return;
                const area = surface.parentElement;
                instance = new SkinViewer({
                    canvas: surface,
                    width: area.clientWidth,
                    height: area.clientHeight,
                    pixelRatio: Math.min(2, window.devicePixelRatio || 1),
                    renderPaused: true,
                    skin: skin.canvas,
                    model: skin.height === 32 ? 'default' : 'auto-detect',
                    fov: 34,
                    zoom: 0.88
                });
                initialModel.current = instance.playerObject.skin.modelType;
                setModel(initialModel.current);
                instance.playerWrapper.rotation.y = -0.32;
                instance.controls.minDistance = 25;
                instance.controls.maxDistance = 105;
                instance.controls.enablePan = false;
                instance.controls.update();
                instance.controls.saveState();
                instance.controls.addEventListener('change', redraw);
                surface.addEventListener('webglcontextlost', unavailable);
                viewer.current = { instance, WalkingAnimation };
                observer = new ResizeObserver(() => {
                    if (!instance || !area.clientWidth || !area.clientHeight) return;
                    instance.setSize(area.clientWidth, area.clientHeight);
                    redraw();
                });
                observer.observe(area);
                instance.render();
                setState('ready');
            } catch {
                unavailable();
            }
        }
        start();
        return () => {
            alive = false;
            surface.removeEventListener('webglcontextlost', unavailable);
            release();
        };
    }, [skin]);

    useEffect(() => {
        const surface = canvas.current;
        if (ready && document.activeElement === surface?.closest('dialog')?.querySelector('.sx-skin-close')) {
            surface.focus({ preventScroll: true });
        }
    }, [ready]);

    useEffect(() => {
        if (!ready || !viewer.current) return;
        const instance = viewer.current.instance;
        const sync = () => {
            instance.renderPaused = !walking || document.hidden;
        };
        sync();
        document.addEventListener('visibilitychange', sync);
        return () => document.removeEventListener('visibilitychange', sync);
    }, [ready, walking]);

    function setArms(next) {
        const { instance } = viewer.current;
        instance.playerObject.skin.modelType = next;
        instance.render();
        setModel(next);
    }

    function toggleWalk() {
        const { instance, WalkingAnimation } = viewer.current;
        if (!instance.animation) {
            instance.animation = new WalkingAnimation();
            instance.animation.speed = 0.8;
        }
        setWalking(!walking);
    }

    function reset() {
        const { instance } = viewer.current;
        instance.renderPaused = true;
        instance.animation = null;
        instance.controls.reset();
        setArms(initialModel.current);
        setWalking(false);
    }

    function move(turn, distance) {
        const { camera, controls } = viewer.current.instance;
        camera.position.applyAxisAngle(camera.up, (turn * Math.PI) / 8).multiplyScalar(distance);
        controls.update();
    }

    function keyboard(event) {
        if (!ready || event.ctrlKey || event.metaKey || event.altKey) return;
        const action = {
            ArrowLeft: () => move(1, 1),
            ArrowRight: () => move(-1, 1),
            ArrowUp: () => move(0, 0.86),
            ArrowDown: () => move(0, 1 / 0.86),
            '+': () => move(0, 0.86),
            '-': () => move(0, 1 / 0.86),
            ' ': toggleWalk,
            Home: reset
        }[event.key];
        if (action) {
            event.preventDefault();
            action();
        }
    }

    return (
        <div className="sx-skin-layout">
            <div>
                <div className="sx-skin-stage">
                    {state === 'loading' && <p role="status">3D-Vorschau wird geladen …</p>}
                    {state === 'fallback' ? (
                        <div className="sx-skin-flat">
                            <img src={skin.canvas.toDataURL()} alt="Flache Skin-Textur" />
                            <p>3D ist nicht verfügbar. Prüfe, ob WebGL im Browser aktiviert ist.</p>
                        </div>
                    ) : (
                        <canvas
                            ref={canvas}
                            tabIndex={ready ? 0 : -1}
                            aria-label="Interaktive 3D-Vorschau"
                            aria-describedby={hint}
                            onKeyDown={keyboard}
                        />
                    )}
                </div>
                {ready && (
                    <div className="sx-skin-tools" role="group" aria-label="Ansicht steuern">
                        {[
                            [FaArrowRotateLeft, 'Nach links drehen', 1, 1],
                            [FaArrowRotateRight, 'Nach rechts drehen', -1, 1],
                            [FaMinus, 'Verkleinern', 0, 1 / 0.86],
                            [FaPlus, 'Vergrößern', 0, 0.86]
                        ].map(([Icon, label, turn, distance]) => (
                            <button
                                key={label}
                                type="button"
                                className={iconButton}
                                title={label}
                                aria-label={label}
                                onClick={() => move(turn, distance)}
                            >
                                <Icon aria-hidden="true" />
                            </button>
                        ))}
                    </div>
                )}
            </div>
            <div className="sx-skin-panel">
                <div className="sx-skin-file" role="status">
                    <FaImage aria-hidden="true" />
                    <div>
                        <strong title={skin.name}>{skin.name}</strong>
                        <span>
                            {skin.width} × {skin.height} Pixel
                        </span>
                    </div>
                </div>
                {ready && (
                    <>
                        <fieldset>
                            <legend>Arme</legend>
                            <div className="sx-skin-options">
                                {models.map(([value, name]) => (
                                    <label key={value}>
                                        <input
                                            type="radio"
                                            name="skin-arms"
                                            value={value}
                                            checked={model === value}
                                            onChange={() => setArms(value)}
                                        />
                                        <span>{name}</span>
                                    </label>
                                ))}
                            </div>
                        </fieldset>
                        <div className="sx-skin-actions">
                            <button type="button" className="sx-btn sx-btn--primary" onClick={toggleWalk}>
                                {walking ? <FaPause aria-hidden="true" /> : <FaPersonWalking aria-hidden="true" />}
                                {walking ? 'Pause' : 'Gehen'}
                            </button>
                            <button type="button" className="sx-btn sx-btn--secondary" onClick={reset}>
                                <FaRotate aria-hidden="true" /> Reset
                            </button>
                        </div>
                        <p id={hint}>Zum Drehen ziehen oder ← / → drücken. Mit dem Mausrad oder + / − zoomen.</p>
                    </>
                )}
                <FileButton choose={choose} replace />
            </div>
        </div>
    );
}

export default function LocalSkinViewer({ onClose }) {
    const dialog = useRef(null);
    const input = useRef(null);
    const generation = useRef(0);
    const heading = useId();
    const [dragging, setDragging] = useState(false);
    const [pending, setPending] = useState(false);
    const [skin, setSkin] = useState(null);
    const [error, setError] = useState('');

    useLayoutEffect(() => {
        const node = dialog.current;
        const opener = document.activeElement;
        const overflow = document.body.style.overflow;
        node.showModal();
        document.body.style.overflow = 'hidden';
        node.querySelector('.sx-skin-drop button')?.focus({ preventScroll: true });
        return () => {
            generation.current++;
            node.close();
            document.body.style.overflow = overflow;
            opener?.focus({ preventScroll: true });
        };
    }, []);

    async function select(files) {
        if (!files.length) return;
        const request = ++generation.current;
        setPending(true);
        setError('');
        try {
            if (files.length !== 1) throw new Error('Wähle genau eine PNG aus.');
            const file = await decodeSkinPng(files[0]);
            if (request === generation.current) {
                setSkin({ ...file, request });
                dialog.current.querySelector('.sx-skin-close').focus({ preventScroll: true });
            }
        } catch (reason) {
            if (request === generation.current)
                setError(reason instanceof DOMException ? 'Die Datei konnte nicht gelesen werden.' : reason.message);
        } finally {
            if (request === generation.current) setPending(false);
        }
    }

    const choose = () => input.current.click();

    return createPortal(
        <dialog
            ref={dialog}
            className="sx-skin-dialog"
            aria-labelledby={heading}
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
            onClick={(event) => {
                if (event.target === dialog.current) onClose();
            }}
            onDragOver={(event) => {
                event.preventDefault();
                if (event.dataTransfer.types.includes('Files')) setDragging(true);
            }}
            onDragLeave={(event) => {
                if (!dialog.current.contains(event.relatedTarget)) setDragging(false);
            }}
            onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                select(event.dataTransfer.files);
            }}
        >
            <div className={`sx-skin-content${dragging ? 'is-dragging' : ''}`}>
                <header>
                    <h2 id={heading}>Skin-Vorschau</h2>
                    <button
                        type="button"
                        className={`${iconButton} sx-skin-close`}
                        aria-label="Schließen"
                        onClick={onClose}
                    >
                        <FaXmark aria-hidden="true" />
                    </button>
                </header>
                <input
                    ref={input}
                    hidden
                    type="file"
                    accept=".png,image/png"
                    onChange={(event) => {
                        select(event.target.files);
                        event.target.value = '';
                    }}
                />
                {skin ? (
                    <SkinPreview key={skin.request} skin={skin} choose={choose} />
                ) : (
                    <EmptyPreview choose={choose} pending={pending} />
                )}
                {error && (
                    <p className="sx-skin-error" role="alert">
                        {error}
                    </p>
                )}
                {pending && skin && <p role="status">Neue Datei wird geprüft …</p>}
                <p className="sx-skin-private">
                    <FaLock aria-hidden="true" /> Deine PNG bleibt auf diesem Gerät.
                </p>
            </div>
        </dialog>,
        document.body
    );
}
