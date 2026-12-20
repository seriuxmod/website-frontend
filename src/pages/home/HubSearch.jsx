import { useEffect, useId, useRef, useState } from 'react';
import { useDebouncedValue } from '@tanstack/react-pacer';
import { Code } from '@connectrpc/connect';
import { FiArrowRight, FiChevronLeft, FiCopy, FiImage, FiSearch, FiServer, FiUser } from 'react-icons/fi';
import { Link, useNavigate } from 'react-router-dom';
import { userApi } from '../../lib/userApi.js';
import { filterDirectory, loadDirectory, mergeServerHits } from '../../lib/serverDirectory.js';
import { socialApi } from '../../lib/socialApi.js';
import { skinApi } from '../../lib/skinApi.js';
import SkinTexturePreview from '../../components/SkinTexturePreview.jsx';
import './hub-search.css';

const filters = ['Alle', 'Spieler', 'Skins', 'Server'];
const icons = { Spieler: FiUser, Skins: FiImage, Server: FiServer };
const uuid = /^[a-f0-9]{8}-?[a-f0-9]{4}-?[a-f0-9]{4}-?[a-f0-9]{4}-?[a-f0-9]{12}$/i;

async function players(query, signal) {
    if (!uuid.test(query)) return userApi.search(query, 6, signal);
    try {
        return [await userApi.byId(query, signal)];
    } catch (error) {
        if (error.status === 404) return [];
        throw error;
    }
}

async function servers(q, signal) {
    const size = 6;
    const [live, directory] = await Promise.allSettled([socialApi.servers.list({ q, size }, signal), loadDirectory()]);
    signal.throwIfAborted();
    if (live.status === 'rejected' && directory.status === 'rejected') throw live.reason;
    const matches = filterDirectory(directory.value?.entries || [], { q });
    const partial =
        live.status === 'rejected' ? 'SeriuxMod-Serverliste' : directory.status === 'rejected' ? 'Server A–Z' : '';
    return {
        items: mergeServerHits(live.value?.items || [], matches, size),
        more: matches.length > size || live.value?.totalPages > 1,
        partial
    };
}
const textures = (cursor, signal) => skinApi.list(cursor, 24, signal);

// Independent requests keep a slow or unavailable category from blocking the others.
function useLookup(key, load, retry) {
    const [state, setState] = useState(null);
    useEffect(() => {
        if (key == null) return;
        const controller = new AbortController();
        const commit = (value) => {
            if (!controller.signal.aborted) setState({ key, retry, ...value });
        };
        load(key, controller.signal).then(
            (data) => commit({ data }),
            (error) => commit({ failed: true, limited: error?.code === Code.ResourceExhausted })
        );
        return () => controller.abort();
    }, [key, load, retry]);
    if (key == null) return {};
    return state?.key === key && state.retry === retry ? state : { loading: true };
}

// The public catalog exposes pixels and hashes only. It has no player or ownership index.
function matchesTexture(texture, query) {
    const term = query.toLowerCase().replaceAll('×', 'x').replace(/\s/g, '');
    const size = texture.width + 'x' + texture.height;
    return (
        ['skin', 'skins'].includes(term) ||
        size.includes(term) ||
        [texture.textureId, texture.pixelSha256, texture.mediaSha256].some((value) => value?.includes(term))
    );
}

function Detail({ row, onBack }) {
    const [notice, setNotice] = useState('');
    const back = useRef(null);
    useEffect(() => {
        back.current?.focus({ preventScroll: true });
    }, []);
    const server = row.kind === 'Server';
    async function copy() {
        try {
            await navigator.clipboard.writeText(row.value.address);
            setNotice('Adresse kopiert.');
        } catch {
            setNotice('Bitte die Adresse oben markieren und kopieren.');
        }
    }
    return (
        <div className="hub-search__detail">
            <button ref={back} type="button" className="sx-btn sx-btn--ghost sx-btn--sm" onClick={onBack}>
                <FiChevronLeft aria-hidden /> Ergebnisse
            </button>
            <strong>{row.title}</strong>
            <span>{row.subtitle}</span>
            {server ? (
                <>
                    {row.value.sources && <small>Aus dem A–Z-Verzeichnis von Laby.net</small>}
                    {row.value.description && <p>{row.value.description}</p>}
                    <button type="button" className="sx-btn sx-btn--secondary sx-btn--sm" onClick={copy}>
                        <FiCopy aria-hidden /> Adresse kopieren
                    </button>
                    {notice && <small role="status">{notice}</small>}
                </>
            ) : (
                <SkinTexturePreview texture={row.value} />
            )}
            <Link
                to={server ? '/community/servers?q=' + encodeURIComponent(row.value.address) : '/community/skins'}
                className="sx-btn sx-btn--ghost sx-btn--sm"
            >
                {server ? 'Serververzeichnis' : 'Skin-Bibliothek'} <FiArrowRight aria-hidden />
            </Link>
        </div>
    );
}

export default function HubSearch({ inlineSubmit = false }) {
    const id = useId();
    const root = useRef(null);
    const input = useRef(null);
    const navigate = useNavigate();
    const [value, setValue] = useState('');
    const [open, setOpen] = useState(false);
    const [filter, setFilter] = useState('Alle');
    const [active, setActive] = useState(null);
    const [detail, setDetail] = useState(null);
    const [retry, setRetry] = useState(0);
    const [pages, setPages] = useState(['']);
    const popup = useRef(null);
    const cursor = pages.at(-1);
    const term = value.trim();
    const [query, debounce] = useDebouncedValue(term, { wait: 320 });
    const waiting = term.length >= 2 && term !== query;
    const searching = open && term.length >= 2 && !waiting;
    const wants = (kind) => searching && (filter === 'Alle' || filter === kind);
    const name = query.replace(/^@/, '');
    const validPlayer = /^[A-Za-z0-9_]{2,16}$/.test(name) || uuid.test(name);
    const player = useLookup(wants('Spieler') && validPlayer ? name : null, players, retry);
    const server = useLookup(wants('Server') ? query : null, servers, retry);
    // Keep a page of public metadata while typing. Do not fetch any texture until selected.
    const skin = useLookup(
        open && term.length >= 2 && (filter === 'Alle' || filter === 'Skins') ? cursor : null,
        textures,
        retry
    );
    const sources = { Spieler: player, Skins: skin, Server: server };
    const failed = Object.keys(sources).filter((kind) => sources[kind].failed);
    if (server.data?.partial) failed.push(server.data.partial);
    const loading = waiting || Object.values(sources).some((source) => source.loading);
    const limit = filter === 'Alle' ? 3 : 24;
    const matches = (skin.data?.items || []).filter((t) => matchesTexture(t, query));
    const rows = searching
        ? [
              ...(player.data || [])
                  .filter((p) => p?.playerId && p.username && /^[a-z0-9_]{1,16}$/i.test(p.username))
                  .slice(0, limit)
                  .map((p) => ({
                      kind: 'Spieler',
                      key: 'p-' + p.playerId,
                      title: p.username,
                      subtitle: p.rank?.displayName
                  })),
              ...(server.data?.items || []).slice(0, limit).map((s) => ({
                  kind: 'Server',
                  key: 's-' + (s.id ?? s.address),
                  title: s.name,
                  subtitle: s.address,
                  value: s
              })),
              ...matches.slice(0, limit).map((t) => ({
                  kind: 'Skins',
                  key: 't-' + t.textureId,
                  title: 'Skin · ' + t.width + ' × ' + t.height,
                  subtitle: t.textureId,
                  value: t
              }))
          ]
        : [];
    const index = rows.findIndex((row) => row.key === active);

    function close() {
        setOpen(false);
        setActive(null);
        setDetail(null);
    }

    useEffect(() => {
        if (!open) return;
        const outside = (event) => {
            if (!root.current?.contains(event.target)) close();
        };
        document.addEventListener('pointerdown', outside);
        document.addEventListener('focusin', outside);
        return () => {
            document.removeEventListener('pointerdown', outside);
            document.removeEventListener('focusin', outside);
        };
    }, [open]);

    useEffect(() => {
        if (index >= 0 && !detail) document.getElementById(id + '-' + index)?.scrollIntoView({ block: 'nearest' });
    }, [index, id, active, detail]);

    useEffect(() => {
        if (popup.current) popup.current.scrollTop = 0;
    }, [cursor, filter, term, detail]);

    function showResults(nextFilter = filter, nextPages = pages) {
        setFilter(nextFilter);
        setPages(nextPages);
        setActive(null);
        setDetail(null);
        input.current?.focus({ preventScroll: true });
        setOpen(true);
    }

    function choose(row) {
        if (row.kind === 'Spieler') {
            close();
            navigate('/@' + encodeURIComponent(row.title));
        } else {
            setDetail(row);
        }
    }

    function submit(event) {
        event.preventDefault();
        if (!open || detail || !rows.length || (loading && index === -1)) {
            showResults();
            if (waiting) debounce.flush();
            else if (!loading && failed.length) setRetry((count) => count + 1);
            return;
        }
        choose(rows[index < 0 ? 0 : index]);
    }

    function move(event) {
        if (event.nativeEvent.isComposing || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
        event.preventDefault();
        if (!open || detail) return showResults();
        if (!rows.length) return;
        const down = event.key === 'ArrowDown';
        const next = index < 0 ? (down ? 0 : rows.length - 1) : (index + (down ? 1 : -1) + rows.length) % rows.length;
        setActive(rows[next].key);
    }

    let hint = '';
    if (term.length < 2) hint = 'Gib mindestens zwei Zeichen ein.';
    else if (loading) hint = 'Suche läuft …';
    else if (filter === 'Spieler' && !validPlayer) hint = 'Gib einen Minecraft-Namen oder eine UUID ein.';
    else if (!rows.length && !failed.length)
        hint =
            skin.data?.nextCursor || pages.length > 1 ? 'Keine Treffer auf dieser Seite.' : 'Keine Treffer gefunden.';

    return (
        <div
            className="hub-search"
            ref={root}
            onKeyDown={(event) => {
                if (event.key !== 'Escape' || event.nativeEvent.isComposing || !open) return;
                event.preventDefault();
                if (detail) showResults();
                else {
                    input.current?.focus({ preventScroll: true });
                    close();
                }
            }}
        >
            <form role="search" className="hub-search__bar" onSubmit={submit}>
                <FiSearch className="hub-search__icon" aria-hidden />
                <input
                    ref={input}
                    id="hub-search-input"
                    role="combobox"
                    aria-label="Spieler, Skins oder Server suchen"
                    autoComplete="off"
                    spellCheck={false}
                    aria-autocomplete="list"
                    aria-expanded={open && !detail}
                    aria-controls={open && !detail ? id : undefined}
                    aria-activedescendant={index >= 0 && !detail ? id + '-' + index : undefined}
                    placeholder="Spieler, Skins oder Server suchen …"
                    maxLength={120}
                    value={value}
                    onFocus={() => {
                        if (term) setOpen(true);
                    }}
                    onClick={() => {
                        if (term) {
                            setOpen(true);
                            setDetail(null);
                        }
                    }}
                    onKeyDown={move}
                    enterKeyHint="search"
                    onChange={(event) => {
                        setValue(event.target.value);
                        setOpen(!!event.target.value.trim());
                        setActive(null);
                        setDetail(null);
                        setPages(['']);
                    }}
                />
                <button
                    type="submit"
                    className={`sx-btn ${inlineSubmit ? 'sx-btn--ghost' : 'sx-btn--primary'} hub-search__submit`}
                    aria-label="Suchen"
                >
                    <span>Suchen</span>
                    <FiArrowRight aria-hidden />
                </button>
            </form>
            {open && (
                <div className="hub-search__popup" ref={popup}>
                    {detail ? (
                        <Detail row={detail} onBack={() => showResults()} />
                    ) : (
                        <>
                            <div role="group" aria-label="Suchbereich" className="hub-search__filters">
                                {filters.map((kind) => (
                                    <button
                                        key={kind}
                                        type="button"
                                        className="sx-btn sx-btn--ghost sx-btn--sm"
                                        aria-pressed={kind === filter}
                                        onClick={() => showResults(kind, [''])}
                                    >
                                        {kind}
                                    </button>
                                ))}
                            </div>
                            {filter === 'Skins' && (
                                <p className="hub-search__note">Nach Textur-ID oder Größe suchen, z. B. 64 × 32.</p>
                            )}
                            <div role="listbox" id={id} aria-label="Suchergebnisse" aria-busy={loading}>
                                {rows.map((row, i) => {
                                    const Icon = icons[row.kind];
                                    return (
                                        <div
                                            key={row.key}
                                            id={id + '-' + i}
                                            role="option"
                                            aria-selected={i === index}
                                            className="hub-search__row"
                                            tabIndex={-1}
                                            onClick={() => choose(row)}
                                        >
                                            <Icon aria-hidden />
                                            <span>
                                                <strong>{row.title}</strong>
                                                {row.subtitle && <small>{row.subtitle}</small>}
                                            </span>
                                            <small>{row.kind === 'Skins' ? 'Skin' : row.kind}</small>
                                        </div>
                                    );
                                })}
                            </div>
                            <p role="status" className={hint ? 'hub-search__note' : 'sr-only'}>
                                {hint || (rows.length ? rows.length + ' Treffer' : '')}
                            </p>
                            {failed.length > 0 && (
                                <div className="hub-search__notice">
                                    <span role="alert">
                                        {failed.join(', ')} derzeit nicht verfügbar.
                                        {failed.some((kind) => sources[kind]?.limited) &&
                                            ' Zu viele Anfragen. Bitte kurz warten.'}
                                    </span>
                                    <button
                                        className="sx-btn sx-btn--ghost sx-btn--sm"
                                        onClick={() => setRetry((count) => count + 1)}
                                    >
                                        Erneut versuchen
                                    </button>
                                </div>
                            )}
                            {searching && (server.data?.more || server.data?.items?.length > limit) && (
                                <Link
                                    className="sx-btn sx-btn--ghost sx-btn--sm"
                                    to={'/community/servers?q=' + encodeURIComponent(query)}
                                    onClick={close}
                                >
                                    Alle Server-Treffer anzeigen <FiArrowRight aria-hidden />
                                </Link>
                            )}
                            {searching && pages.length > 1 && (
                                <button
                                    className="sx-btn sx-btn--ghost sx-btn--sm"
                                    onClick={() => showResults('Skins', pages.slice(0, -1))}
                                >
                                    <FiChevronLeft aria-hidden /> Zurück
                                </button>
                            )}
                            {searching && matches.length > limit ? (
                                <button
                                    className="sx-btn sx-btn--ghost sx-btn--sm"
                                    onClick={() => showResults('Skins')}
                                >
                                    Alle Skin-Treffer anzeigen <FiArrowRight aria-hidden />
                                </button>
                            ) : (
                                searching &&
                                skin.data?.nextCursor && (
                                    <button
                                        className="sx-btn sx-btn--ghost sx-btn--sm"
                                        onClick={() => showResults('Skins', [...pages, skin.data.nextCursor])}
                                    >
                                        Weitere Skins durchsuchen <FiArrowRight aria-hidden />
                                    </button>
                                )
                            )}
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
