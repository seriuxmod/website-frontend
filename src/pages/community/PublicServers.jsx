import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiAlertCircle, FiArrowLeft } from 'react-icons/fi';
import PageHero from '../../components/PageHero.jsx';
import { socialApi } from '../../lib/socialApi.js';
import { batchSize } from '../../lib/serverListing.js';
import ServerDirectory from './ServerDirectory.jsx';
import { CopyButton, FavoriteButton } from './ServerButtons.jsx';
import './public-servers.css';

const FAVORITES = 'seriuxmod.server-favorites.v1';

// Addresses stay in this browser. URL is only used to validate bracketed IPv6 literals.
function normalizeAddress(input) {
    if (typeof input !== 'string') return '';
    const raw = input.trim().toLowerCase();
    if (!raw || raw.length > 259) return '';
    if (!raw.startsWith('[') && raw.split(':').length > 2) {
        if (!/^[\da-f:.]+$/.test(raw)) return '';
        try {
            return new URL('http://[' + raw + ']').hostname;
        } catch {
            return '';
        }
    }
    const parts = /^(\[[\da-f:.]+\]|[a-z\d.-]+)(?::(\d{1,5}))?$/.exec(raw);
    if (!parts) return '';
    const [, host, port] = parts;
    if (port && (+port < 1 || +port > 65535)) return '';
    const suffix = port && +port !== 25565 ? ':' + Number(port) : '';
    if (host.startsWith('[')) {
        try {
            return new URL('http://' + host).hostname + suffix;
        } catch {
            return '';
        }
    }
    const labels = host.split('.');
    if (host.length > 253 || labels.some((label) => !/^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/.test(label))) return '';
    if (/^[\d.]+$/.test(host) && (labels.length !== 4 || labels.some((part) => +part > 255 || String(+part) !== part)))
        return '';
    return host + suffix;
}

function readFavorites() {
    try {
        const stored = JSON.parse(localStorage.getItem(FAVORITES) ?? '[]');
        if (Array.isArray(stored) && stored.every((item) => typeof item === 'string' && normalizeAddress(item))) {
            return [...new Set(stored.map(normalizeAddress))];
        }
    } catch {
        /* Storage can be disabled or inaccessible in private browsing. */
    }
    return null;
}

function CommunityServers({ search, pins, toggle }) {
    const [page, setPage] = useState(0);
    const [retry, setRetry] = useState(0);
    const [state, setState] = useState({ loading: true, items: [] });
    useEffect(() => {
        const controller = new AbortController();
        setState((prev) => ({ ...prev, loading: true, error: null }));
        socialApi.servers.list({ q: search, page, size: batchSize }, controller.signal).then(
            (data) => {
                if (!controller.signal.aborted)
                    setState((prev) => ({
                        items: page ? [...prev.items, ...data.items] : data.items,
                        more: data.totalPages > page + 1
                    }));
            },
            (error) => {
                if (!controller.signal.aborted)
                    setState((prev) => ({
                        ...prev,
                        loading: false,
                        error: error.message || 'Bitte versuche es noch einmal.'
                    }));
            }
        );
        return () => controller.abort();
    }, [search, page, retry]);
    if (!state.loading && !state.error && !state.items.length) return null;
    return (
        <section className="server-hub__public" aria-label="Aus der SeriuxMod-Community">
            {state.items.length > 0 && <h2>Aus der SeriuxMod-Community</h2>}
            {state.items.map(({ id, name, address, description, supportedVersions, onlinePlayers, maxPlayers }) => (
                <article key={id} className="server-local-row">
                    <FavoriteButton
                        name={name}
                        address={address}
                        pinned={!!pins?.includes(normalizeAddress(address))}
                        toggle={toggle}
                    />
                    <div>
                        <h3>{name}</h3>
                        {description && <p>{description}</p>}
                        {supportedVersions?.length > 0 && <small>Minecraft {supportedVersions.join(', ')}</small>}
                    </div>
                    <span>
                        {onlinePlayers == null
                            ? 'Keine Spielerzahl gemeldet'
                            : onlinePlayers + (maxPlayers == null ? '' : ' / ' + maxPlayers) + ' Spieler gemeldet'}
                    </span>
                    <CopyButton address={address} />
                </article>
            ))}
            {state.loading ? (
                <p role="status">SeriuxMod-Server werden geladen …</p>
            ) : state.error ? (
                <div role="alert" className="server-message">
                    <FiAlertCircle aria-hidden /> SeriuxMod-Serverliste gerade nicht verfügbar.{' '}
                    {state.error.split(' Bei Schreibaktionen')[0]}
                    <button className="sx-btn sx-btn--secondary sx-btn--sm" onClick={() => setRetry((n) => n + 1)}>
                        Erneut versuchen
                    </button>
                </div>
            ) : (
                state.more && (
                    <button className="sx-btn sx-btn--secondary sx-btn--sm" onClick={() => setPage((n) => n + 1)}>
                        Weitere Server anzeigen
                    </button>
                )
            )}
        </section>
    );
}

export default function PublicServers() {
    const [params] = useSearchParams();
    const search = (params.get('q') || '').trim().slice(0, 120);
    const [pins, setPins] = useState(readFavorites);
    const [notice, setNotice] = useState('');

    useEffect(() => {
        const refresh = (event) => {
            if (event.key === FAVORITES || event.key === null) setPins(readFavorites());
        };
        window.addEventListener('storage', refresh);
        return () => window.removeEventListener('storage', refresh);
    }, []);

    useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(() => setNotice(''), 2700);
        return () => clearTimeout(timer);
    }, [notice]);

    function toggle(raw) {
        const value = normalizeAddress(raw);
        if (!value) return setNotice('Diese Adresse lässt sich nicht speichern.');
        const current = readFavorites();
        if (!current) return setNotice('Favoriten sind in diesem Browser nicht verfügbar.');
        const remove = current.includes(value);
        const next = remove ? current.filter((entry) => entry !== value) : [value, ...current];
        try {
            localStorage.setItem(FAVORITES, JSON.stringify(next));
            setPins(next);
            setNotice(remove ? 'Favorit entfernt.' : 'Adresse gespeichert.');
        } catch {
            setNotice('Dein Browser konnte diese Änderung nicht speichern.');
        }
    }

    return (
        <main className="server-hub">
            <PageHero
                eyebrow={
                    <Link to="/" className="server-hub__back">
                        <FiArrowLeft aria-hidden /> Startseite
                    </Link>
                }
                title={
                    <>
                        Minecraft-Server <span>entdecken</span>
                    </>
                }
                description="Finde deinen nächsten Server nach Sprache, Spielmodus oder Spielerzahl."
            />
            <div className="server-hub__shell">
                <ServerDirectory pins={pins} toggle={toggle} />
                <CommunityServers key={search} search={search} pins={pins} toggle={toggle} />
            </div>
            <div role="status" className="server-toast">
                {notice}
            </div>
        </main>
    );
}
