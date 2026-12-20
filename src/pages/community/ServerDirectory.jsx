import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaStar } from 'react-icons/fa6';
import { FiChevronDown, FiFilter, FiSearch, FiStar, FiX } from 'react-icons/fi';
import { initial, loadDirectory } from '../../lib/serverDirectory.js';
import { batchSize, counts, enrichEntries, number, rankedServers, shownCount } from '../../lib/serverListing.js';
import stats from '../../data/server-statistics.json';
import languages from '../../data/server-languages.json';
import { Highlights, ServerSidebar } from './ServerShowcase.jsx';
import { CopyButton, Delta, FavoriteButton, ModeTags } from './ServerButtons.jsx';
import ServerMark from './ServerMark.jsx';

const letters = [...'#ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const languageName = new Intl.DisplayNames(['de'], { type: 'language' });
const sortOptions = { online: 'Spieler online', rating: 'Bestbewertet', trend: 'Im Aufwind' };
const asOf = stats.asOf.split('-').reverse().join('.');

function Trend({ curve }) {
    if (!curve) return null;
    const points = curve.map((value, i) => [(17 - curve.length + i) * 3, 20 - value].join(',')).join(' ');
    return (
        <svg
            viewBox="0 0 48 20"
            className="server-curve"
            role="img"
            aria-label="Angenäherter relativer Verlauf aus der Laby-Abbildung"
        >
            <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
        </svg>
    );
}

function ServerRow({ server, rank, pinned, toggle }) {
    const { name, address, tags, online, languages: codes, rating, votes, curve, change } = server;
    const title = codes.map((code) => languageName.of(code)).join(', ');
    return (
        <tr>
            <td>
                <FavoriteButton name={name} address={address} pinned={pinned} toggle={toggle} />
            </td>
            <td className="server-rank">{rank}</td>
            <td className="server-identity">
                <div>
                    <ServerMark server={server} />
                    <div>
                        <strong title={name}>{name}</strong>
                        <CopyButton address={address} />
                    </div>
                </div>
            </td>
            <td className="server-modes">
                <ModeTags tags={tags} />
            </td>
            <td className="server-score">
                {rating != null ? (
                    <>
                        <span>
                            <FaStar aria-hidden />
                            {rating.toFixed(2)}
                        </span>
                        <small>{votes} Bewertungen</small>
                    </>
                ) : (
                    '–'
                )}
            </td>
            <td className="server-langs" title={title}>
                {codes.length ? codes.slice(0, 2).join(' · ').toUpperCase() : '–'}
                {codes.length > 2 && <small>+{codes.length - 2}</small>}
            </td>
            <td className="server-trace">
                <Trend curve={curve} />
            </td>
            <td className="server-online">{number(online)}</td>
            <td className="server-change">
                <Delta change={change} />
            </td>
        </tr>
    );
}

function SelectFilter({ label, value, options, onChange }) {
    return (
        <label className="server-selector">
            <FiFilter aria-hidden />
            <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
                <option value="">{label}</option>
                {options.map(([key, text]) => (
                    <option key={key} value={key}>
                        {text}
                    </option>
                ))}
            </select>
            <FiChevronDown aria-hidden />
        </label>
    );
}

function ServerIndex({ entries, letter, chooseLetter, select }) {
    const items = entries.filter((entry) => initial(entry) === letter);
    return (
        <section className="server-index" aria-labelledby="server-index-title">
            <h2 id="server-index-title">Server A–Z</h2>
            <p>Alle {entries.length} gelisteten Server</p>
            <div role="group" aria-label="Anfangsbuchstabe" className="server-index__letters">
                {letters.map((key) => (
                    <button
                        key={key}
                        type="button"
                        className="sx-btn sx-btn--secondary sx-btn--sm"
                        aria-pressed={key === letter}
                        onClick={() => chooseLetter(key)}
                    >
                        {key}
                    </button>
                ))}
            </div>
            <div className="server-index__panel">
                <h3 aria-live="polite">
                    {letter} · {items.length} Server
                </h3>
                <ul className="server-index__list">
                    {items.map((server) => (
                        <li key={server.address}>
                            <button
                                className="sx-btn sx-btn--ghost"
                                onClick={() => select(server)}
                                title={server.address}
                            >
                                <span>{server.name}</span> <small>{number(server.online)}</small>
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}

function Catalog({ entries, pins, toggle }) {
    const [params, setParams] = useSearchParams();
    const results = useRef(null);
    const urlQuery = (params.get('q') || '').slice(0, 120);
    const [q, setQuery] = useState(urlQuery);
    const pending = useRef(null);

    const modes = useMemo(() => counts(entries, 'tags'), [entries]);
    const mainModes = modes.filter(([, count]) => count >= 5);
    const languageOptions = useMemo(
        () =>
            counts(entries, 'languages')
                .map(([code]) => [code, languageName.of(code)])
                .sort((a, b) => a[1].localeCompare(b[1], 'de')),
        [entries]
    );
    const highlights = useMemo(
        () =>
            Object.keys(stats.highlights)
                .map((address) => entries.find((e) => e.address === address))
                .filter(Boolean),
        [entries]
    );
    const trending = useMemo(
        () =>
            rankedServers(entries, { sort: 'trend' })
                .filter((e) => e.change > 0)
                .slice(0, 5),
        [entries]
    );
    const sort = Object.hasOwn(sortOptions, params.get('sort')) ? params.get('sort') : 'online';
    const mode = modes.find(([key]) => key === params.get('mode'))?.[0] || '';
    const language = languageOptions.find(([key]) => key === params.get('lang'))?.[0] || '';
    const letter = letters.includes(params.get('letter')) ? params.get('letter') : 'A';
    const online = params.get('online') === '1';
    const partners = params.get('partners') === '1';
    const pinnedOnly = params.get('saved') === '1';
    const matches = rankedServers(entries, {
        q,
        mode,
        language,
        online,
        partners,
        sort,
        pins: pinnedOnly ? pins || [] : null
    });
    const shown = shownCount(q === urlQuery ? params.get('p') : 1, matches.length);
    const remaining = matches.length - shown;
    const filtered = q || online || partners || pinnedOnly || mode || language;

    function jump() {
        results.current?.focus({ preventScroll: true });
        results.current?.scrollIntoView({ block: 'start' });
    }
    useEffect(() => {
        if (pending.current === urlQuery) {
            pending.current = null;
            return;
        }
        setQuery(urlQuery);
        if (!urlQuery) return;
        const frame = requestAnimationFrame(jump);
        return () => cancelAnimationFrame(frame);
    }, [urlQuery]);

    // Keep rapid typing synchronous. Only settled queries reach router and RPC.
    useEffect(() => {
        if (q === urlQuery) return;
        const timer = setTimeout(() => {
            pending.current = q;
            update({ q }, { replace: true });
        }, 300);
        return () => clearTimeout(timer);
    }, [q, urlQuery, params]);

    function update(values, { replace = false, scroll = false, reset = false } = {}) {
        const next = new URLSearchParams(params);
        if (reset) {
            ['q', 'mode', 'lang', 'saved', 'online', 'partners', 'sort'].forEach((key) => next.delete(key));
            pending.current = null;
            setQuery(values.q || '');
        } else if (q !== urlQuery) {
            if (q) next.set('q', q);
            else next.delete('q');
            pending.current = q;
        }
        if (!('letter' in values)) next.delete('p');
        for (const [k, v] of Object.entries(values)) {
            if (v) next.set(k, v);
            else next.delete(k);
        }
        setParams(next, { replace, preventScrollReset: true });
        if (scroll) jump();
    }
    const select = (server) => update({ q: server.address }, { reset: true, scroll: true });
    const selectMode = (tag) => update({ mode: mode === tag ? '' : tag }, { reset: true, scroll: true });

    return (
        <>
            <Highlights servers={highlights} select={select} />
            <div className="server-layout">
                <section className="server-main" aria-labelledby="all-servers" ref={results} tabIndex={-1}>
                    <div className="server-main__heading">
                        <div>
                            <h2 id="all-servers">Alle Server</h2>
                            <p>
                                <a href={stats.source} target="_blank" rel="noreferrer">
                                    Laby.net
                                </a>{' '}
                                · Stand <time dateTime={stats.asOf}>{asOf}</time> · keine Live-Daten
                            </p>
                        </div>
                        <div className="server-tabs" role="group" aria-label="Sortierung">
                            {Object.entries(sortOptions).map(([key, title]) => (
                                <button
                                    key={key}
                                    className="sx-btn sx-btn--ghost sx-btn--sm"
                                    aria-pressed={sort === key}
                                    onClick={() => update({ sort: key === 'online' ? '' : key })}
                                >
                                    {title}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="server-board">
                        <div className="server-controls">
                            <div className="server-fields">
                                <label className="server-search">
                                    <FiSearch aria-hidden />
                                    <input
                                        type="search"
                                        aria-label="Server suchen"
                                        placeholder="Nach Name, IP oder Spielmodus suchen"
                                        value={q}
                                        maxLength={120}
                                        autoComplete="off"
                                        spellCheck={false}
                                        onChange={(e) => setQuery(e.target.value)}
                                    />
                                </label>
                                <SelectFilter
                                    label="Sprache"
                                    options={languageOptions}
                                    value={language}
                                    onChange={(lang) => update({ lang })}
                                />
                                <SelectFilter
                                    label="Spielmodus"
                                    options={modes.map(([tag]) => [tag, tag])}
                                    value={mode}
                                    onChange={(mode) => update({ mode })}
                                />
                                <button
                                    className="sx-btn sx-btn--secondary sx-btn--sm"
                                    aria-pressed={partners}
                                    title="Bestätigte SeriuxMod-Partner"
                                    onClick={() => update({ partners: partners ? '' : 1 })}
                                >
                                    Nur Partner
                                </button>
                            </div>
                            <div className="server-controls__line">
                                <span>Adresse anklicken zum Kopieren.</span>
                                <button
                                    className="sx-btn sx-btn--ghost"
                                    aria-pressed={online}
                                    onClick={() => update({ online: online ? '' : 1 })}
                                >
                                    Nur online
                                </button>
                                {(pins?.length > 0 || pinnedOnly) && (
                                    <button
                                        className="sx-btn sx-btn--ghost"
                                        aria-pressed={pinnedOnly}
                                        onClick={() => update({ saved: pinnedOnly ? '' : 1 })}
                                    >
                                        <FiStar aria-hidden />
                                        Gemerkt
                                    </button>
                                )}
                                {filtered && (
                                    <button
                                        className="sx-btn sx-btn--ghost"
                                        onClick={() => update({}, { reset: true })}
                                    >
                                        Filter löschen <FiX aria-hidden />
                                    </button>
                                )}
                            </div>
                        </div>
                        <table className="server-table" aria-label="Serverrangliste">
                            <colgroup>
                                {[
                                    'pin',
                                    'rank',
                                    'identity',
                                    'modes',
                                    'score',
                                    'langs',
                                    'trace',
                                    'online',
                                    'change'
                                ].map((name) => (
                                    <col key={name} className={'col-' + name} />
                                ))}
                            </colgroup>
                            <thead>
                                <tr>
                                    <th>
                                        <span className="sr-only">Favorit</span>
                                    </th>
                                    <th>#</th>
                                    <th>Server</th>
                                    <th>Spielmodi</th>
                                    <th>Bewertung</th>
                                    <th>Sprache</th>
                                    <th>
                                        <span className="sr-only">Verlauf</span>
                                    </th>
                                    <th>Online</th>
                                    <th>
                                        Zur
                                        <br />
                                        Vorwoche
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {matches.slice(0, shown).map((server, i) => (
                                    <ServerRow
                                        key={server.address}
                                        server={server}
                                        rank={i + 1}
                                        pinned={!!pins?.includes(server.address)}
                                        toggle={toggle}
                                    />
                                ))}
                            </tbody>
                        </table>
                        {!shown && (
                            <div className="server-no-results">
                                <h3>
                                    {partners && !entries.some((entry) => entry.partner)
                                        ? 'Bisher sind keine SeriuxMod-Partner hinterlegt.'
                                        : 'Kein Server gefunden'}
                                </h3>
                                <button
                                    className="sx-btn sx-btn--secondary sx-btn--sm"
                                    onClick={() => update({}, { reset: true })}
                                >
                                    Alle Server anzeigen
                                </button>
                            </div>
                        )}
                        <div className="server-board__footer">
                            <span>
                                <b>{matches.length}</b> Server
                            </span>
                            <small aria-live="polite">
                                {shown} von {matches.length}
                            </small>
                            {remaining > 0 && (
                                <button
                                    className="sx-btn sx-btn--secondary sx-btn--sm"
                                    onClick={() => update({ p: shown / batchSize + 1 }, { replace: true })}
                                >
                                    {Math.min(remaining, batchSize)} weitere anzeigen
                                </button>
                            )}
                            {shown > batchSize && (
                                <button
                                    className="sx-btn sx-btn--ghost sx-btn--sm"
                                    onClick={() => update({}, { replace: true, scroll: true })}
                                >
                                    Weniger
                                </button>
                            )}
                        </div>
                    </div>
                </section>
                <ServerSidebar trending={trending} stats={stats} select={select} />
            </div>
            <section className="server-game-list" aria-labelledby="server-games">
                <h2 id="server-games">Nach Spielmodus entdecken</h2>
                <p>Spielmodi mit mindestens fünf gelisteten Servern</p>
                <div>
                    {mainModes.map(([tag, count]) => (
                        <button
                            type="button"
                            key={tag}
                            className="sx-btn sx-btn--secondary sx-btn--sm"
                            aria-pressed={mode === tag}
                            onClick={() => selectMode(tag)}
                        >
                            {tag} ({count})
                        </button>
                    ))}
                </div>
            </section>
            <ServerIndex
                entries={entries}
                select={select}
                letter={letter}
                chooseLetter={(letter) => update({ letter })}
            />
            <p className="server-source">
                Adressen und Spielerzahlen aus dem{' '}
                <a href={stats.source} target="_blank" rel="noreferrer">
                    Laby-Verzeichnis
                </a>{' '}
                vom {asOf}. Sprachen nach den{' '}
                <a
                    href="https://github.com/LabyMod/server-media/tree/77c2fd94ffc99c7c67e7590476b8efda914d2f0d/minecraft_servers"
                    target="_blank"
                    rel="noreferrer"
                >
                    Serverprofilen
                </a>
                . Bewertungen und Wochenwerte stammen teilweise aus früheren Abbildungen. Kurven und Tagesverlauf sind
                Näherungen. Ein Strich bedeutet, dass keine Angabe vorliegt.
            </p>
        </>
    );
}

export default function ServerDirectory(props) {
    const [state, setState] = useState(null);
    const [retry, setRetry] = useState(0);
    useEffect(() => {
        let active = true;
        loadDirectory()
            .then((snapshot) => {
                if (active) setState({ entries: enrichEntries(snapshot.entries, stats, languages) });
            })
            .catch(() => {
                if (active) setState({ failed: true });
            });
        return () => {
            active = false;
        };
    }, [retry]);
    if (!state)
        return (
            <div className="server-message" role="status">
                Serververzeichnis wird geladen …
            </div>
        );
    if (state.failed)
        return (
            <div className="server-message" role="alert">
                Das Verzeichnis konnte nicht geladen werden.
                <button
                    className="sx-btn sx-btn--secondary sx-btn--sm"
                    onClick={() => {
                        setState(null);
                        setRetry((n) => n + 1);
                    }}
                >
                    Erneut versuchen
                </button>
            </div>
        );
    return <Catalog entries={state.entries} {...props} />;
}
