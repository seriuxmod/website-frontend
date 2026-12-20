import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiCopy, FiMessageSquare, FiRepeat } from 'react-icons/fi';
import HudPlayground from './HudPlayground.jsx';

function PortalCoordinates() {
    const [nether, setNether] = useState(false);
    const [coords, setCoords] = useState(['', '']);
    const [notice, setNotice] = useState('');
    const from = nether ? 'Nether' : 'Oberwelt';
    const to = nether ? 'Oberwelt' : 'Nether';
    const complete = coords.every((value) => /^-?\d{1,8}$/.test(value.trim()));
    const target = coords.map((value) => Math.floor(Number(value) * (nether ? 8 : 1 / 8)));
    const result = 'X ' + target[0] + ' · Z ' + target[1];

    async function copy() {
        try {
            await navigator.clipboard.writeText(result);
            setNotice('Kopiert');
        } catch {
            setNotice('Bitte markiere das Ergebnis zum Kopieren.');
        }
    }
    return (
        <div className="hub-tool">
            <h4>Portalrechner</h4>
            <button
                type="button"
                className="sx-btn sx-btn--secondary sx-btn--sm"
                onClick={() => {
                    setNether(!nether);
                    setNotice('');
                }}
            >
                {from} → {to} <FiRepeat aria-hidden />
            </button>
            <div className="hub-coords">
                {['X', 'Z'].map((axis, i) => (
                    <label key={axis}>
                        {axis} · {from}
                        <input
                            type="text"
                            maxLength={9}
                            autoComplete="off"
                            value={coords[i]}
                            onChange={(event) => {
                                const value = event.target.value;
                                setCoords(coords.map((coord, index) => (i === index ? value : coord)));
                                setNotice('');
                            }}
                        />
                    </label>
                ))}
            </div>
            <div role="status">
                {complete ? (
                    <>
                        <b>
                            {to} · {result}
                        </b>{' '}
                        <button className="sx-btn sx-btn--ghost sx-btn--sm" type="button" onClick={copy}>
                            <FiCopy aria-hidden /> Kopieren
                        </button>{' '}
                        {notice}
                    </>
                ) : (
                    'Gib zwei ganze Blockkoordinaten ein.'
                )}
            </div>
            <small>
                Der Rechner skaliert X und Z im Verhältnis 8 zu 1. Der genaue Portalstandort hängt vom Gelände und
                vorhandenen Portalen ab.
            </small>
        </div>
    );
}

function ChatFilter() {
    const [lines, setLines] = useState('');
    const [query, setQuery] = useState('');
    const term = query.toLowerCase().trim();
    const matches = term ? lines.split(/\r?\n/).filter((line) => line.toLowerCase().includes(term)) : [];
    return (
        <div className="hub-tool">
            <h4>
                <FiMessageSquare aria-hidden /> Chatfilter ausprobieren
            </h4>
            <label>
                Eigene Chatzeilen
                <textarea
                    rows={3}
                    value={lines}
                    maxLength={20000}
                    spellCheck={false}
                    autoComplete="off"
                    onChange={(event) => setLines(event.target.value)}
                />
            </label>
            <label>
                Nach Name oder Text filtern
                <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={128}
                />
            </label>
            {term && <div role="status">{matches.length} passende Zeilen</div>}
            {matches.length > 0 && <pre>{matches.join('\n')}</pre>}
            <small>Nur in diesem Tab. Beim Verlassen der Seite wird deine Eingabe gelöscht.</small>
        </div>
    );
}

function StartGuide() {
    return (
        <div className="hub-tool">
            <h4>Vor dem ersten Start</h4>
            <p>
                Der Launcher ist noch nicht öffentlich zum Download verfügbar. Du kannst dein Setup schon im Browser
                vorbereiten.
            </p>
            <Link className="sx-btn sx-btn--secondary" to="/community/skins">
                Skin ansehen
            </Link>
            <Link className="sx-btn sx-btn--secondary" to="/community/servers">
                Server merken
            </Link>
            <Link className="hub-link" to="/community/blog">
                Neuigkeiten zur Alpha ansehen →
            </Link>
        </div>
    );
}

export default function ClientTools({ active }) {
    return (
        <div className="hub-tools" id="hub-tools">
            <div hidden={active !== 'hud'}>
                <HudPlayground />
            </div>
            <div hidden={active !== 'chat'}>
                <ChatFilter />
            </div>
            <div hidden={active !== 'map'}>
                <PortalCoordinates />
            </div>
            <div hidden={active !== 'setup'}>
                <StartGuide />
            </div>
        </div>
    );
}
