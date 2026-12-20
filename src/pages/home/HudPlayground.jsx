import { useEffect, useId, useRef, useState } from 'react';
import { FaArrowRotateLeft, FaClock, FaComputerMouse } from 'react-icons/fa6';
import './hud-playground.css';

const start = { clock: [0, 0], cps: [1, 0], keys: [0, 1] };
const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const keys = ['W', 'A', 'S', 'D'];
const clamp = (value) => Math.max(0, Math.min(1, value));
const time = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

function LocalClock() {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);
    return (
        <>
            <FaClock aria-hidden="true" />
            {time.format(now)}
        </>
    );
}

export default function HudPlayground() {
    const hint = useId();
    const drag = useRef(null);
    const [positions, setPositions] = useState(start);
    const [pressed, setPressed] = useState({});
    const [clicks, setClicks] = useState([]);
    const [touchKey, setTouchKey] = useState(null);

    useEffect(() => {
        const clear = () => setPressed({});
        window.addEventListener('blur', clear);
        return () => window.removeEventListener('blur', clear);
    }, []);

    // Keep an actual rolling one-second window, without polling while idle.
    useEffect(() => {
        if (!clicks.length) return;
        const timer = setTimeout(
            () => {
                const cutoff = performance.now() - 1000;
                setClicks((list) => list.filter((at) => at > cutoff));
            },
            clicks[0] + 1000 - performance.now()
        );
        return () => clearTimeout(timer);
    }, [clicks]);

    function handleKey(event) {
        const key = event.key.toUpperCase();
        if (keys.includes(key) && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey) {
            setPressed((current) => ({ ...current, [key]: event.type === 'keydown' }));
        }
    }

    function widget(id, label, content) {
        const [x, y] = positions[id];
        const move = (a, b) => setPositions((current) => ({ ...current, [id]: [clamp(a), clamp(b)] }));
        return (
            <button
                type="button"
                aria-label={label}
                aria-describedby={hint}
                className={`hud-lab__item hud-lab__${id}`}
                style={{ '--x': `${100 * x}%`, '--y': `${100 * y}%` }}
                onKeyDown={(event) => {
                    const direction = arrows[event.key];
                    if (!direction) return;
                    event.preventDefault();
                    event.stopPropagation();
                    const step = event.shiftKey ? 0.1 : 0.025;
                    move(x + step * direction[0], y + step * direction[1]);
                }}
                onPointerDown={(event) => {
                    if (!event.isPrimary || event.button !== 0) return;
                    const el = event.currentTarget;
                    if (event.target.tagName === 'KBD') setTouchKey(event.target.textContent);
                    el.focus({ preventScroll: true });
                    el.setPointerCapture(event.pointerId);
                    const rect = el.getBoundingClientRect();
                    drag.current = { dx: event.clientX - rect.left, dy: event.clientY - rect.top };
                }}
                onLostPointerCapture={() => setTouchKey(null)}
                onPointerMove={(event) => {
                    const el = event.currentTarget;
                    if (!drag.current || !el.hasPointerCapture(event.pointerId)) return;
                    const box = el.parentElement.getBoundingClientRect();
                    const rect = el.getBoundingClientRect();
                    const left = event.clientX - drag.current.dx;
                    const top = event.clientY - drag.current.dy;
                    if (Math.hypot(left - rect.left, top - rect.top) > 3) drag.current.moved = true;
                    if (drag.current.moved)
                        move(
                            (left - box.left) / Math.max(1, box.width - rect.width),
                            (top - box.top) / Math.max(1, box.height - rect.height)
                        );
                }}
            >
                {content}
            </button>
        );
    }

    return (
        <div className="hud-lab">
            <div
                className="hud-lab__scene"
                role="group"
                aria-label="HUD im Browser ausprobieren"
                tabIndex={0}
                onKeyDown={handleKey}
                onKeyUp={handleKey}
                onBlur={() => setPressed({})}
                onPointerDownCapture={(event) => {
                    if (event.isPrimary) drag.current = null;
                }}
                onClick={(event) => {
                    if (event.detail && drag.current?.moved) return;
                    const now = performance.now();
                    setClicks((list) => [...list.filter((at) => at > now - 1000), now]);
                }}
            >
                <div className="hud-lab__area">
                    {widget('clock', 'Ortszeit verschieben', <LocalClock />)}
                    {widget(
                        'cps',
                        `${clicks.length} Klicks pro Sekunde, Zähler verschieben`,
                        <>
                            <FaComputerMouse aria-hidden="true" />
                            {clicks.length} CPS
                        </>
                    )}
                    {widget(
                        'keys',
                        'WASD-Anzeige verschieben',
                        keys.map((key) => (
                            <kbd key={key} className={pressed[key] || key === touchKey ? 'is-down' : ''}>
                                {key}
                            </kbd>
                        ))
                    )}
                </div>
            </div>
            <div className="hud-lab__bar">
                <div id={hint}>
                    <strong>Browser-Vorschau · lokal</strong>
                    <span>Ziehen oder Pfeiltasten nutzen</span>
                </div>
                <button
                    type="button"
                    className="sx-btn sx-btn--secondary sx-btn--sm"
                    onClick={() => setPositions(start)}
                    aria-label="HUD-Positionen zurücksetzen"
                >
                    <FaArrowRotateLeft aria-hidden="true" /> Zurücksetzen
                </button>
            </div>
        </div>
    );
}
