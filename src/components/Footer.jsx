import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowUp, FiArrowUpRight, FiDatabase, FiGithub, FiLayers, FiUsers } from 'react-icons/fi';
import { statusApi } from '../lib/statusAdminApi.js';
import { statusPresentation } from '../lib/statusPresentation.js';
import './footer.css';

const columns = [
    [
        'Entdecken',
        [
            ['SeriuxMod Client', '/client'],
            ['Skin-Bibliothek', '/community/skins'],
            ['Serverliste', '/community/servers'],
            ['Shop', '/store']
        ]
    ],
    [
        'Community',
        [
            ['Neuigkeiten', '/community/blog'],
            ['Forum', '/forum'],
            ['Clans', '/clans'],
            ['Alle Bereiche', '/community']
        ]
    ],
    [
        'Dein Konto',
        [
            ['Freunde', '/friends'],
            ['Partys', '/party'],
            ['Benachrichtigungen', '/notifications'],
            ['Kontosicherheit', '/me/settings/security']
        ]
    ],
    [
        'Hilfe',
        [
            ['Häufige Fragen', '/client#faq'],
            ['Kontakt', '/community/support'],
            ['Ideen & Feedback', '/community/feedback'],
            ['Systemstatus', '/status']
        ]
    ]
];

function SystemStatus() {
    const [state, setState] = useState({ loading: true, error: false, status: 'UNKNOWN' });
    useEffect(() => {
        const controller = new AbortController();
        statusApi
            .summary(controller.signal)
            .then((data) => {
                if (!controller.signal.aborted) setState({ loading: false, error: false, status: data.overallStatus });
            })
            .catch((error) => {
                if (error.name !== 'AbortError' && !controller.signal.aborted)
                    setState({ loading: false, error: true, status: 'UNKNOWN' });
            });
        return () => controller.abort();
    }, []);
    const view = statusPresentation(state.status);
    return (
        <Link to="/status" className="sx-footer-status">
            <i
                className={state.loading ? 'animate-pulse bg-zinc-500' : state.error ? 'bg-zinc-500' : view.dot}
                aria-hidden="true"
            />
            {state.loading
                ? 'Systemstatus wird geladen'
                : state.error
                  ? 'Systemstatus nicht verfügbar'
                  : `Systemstatus · ${view.label}`}
        </Link>
    );
}

const when = new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
});
const integer = new Intl.NumberFormat('de-DE');

// This timestamped snapshot contains only two aggregate counts. No admin RPCs
// or database access from the browser, including during local development.
function DatabaseStats() {
    const [stats, setStats] = useState(null);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        const signal = controller.signal;
        setStats(null);
        fetch('/community-stats.json', { cache: 'no-cache', signal })
            .then((response) => {
                if (!response.ok) throw new Error('Datenbankstatistik nicht verfügbar');
                return response.json();
            })
            .then(({ profiles, textures, asOf }) => {
                if (
                    ![profiles, textures].every((n) => Number.isSafeInteger(n) && n >= 0) ||
                    typeof asOf !== 'string' ||
                    !Number.isFinite(Date.parse(asOf))
                ) {
                    throw new Error('Ungültiger Datenstand');
                }
                if (!signal.aborted) setStats({ profiles, textures, asOf });
            })
            .catch(() => {
                if (!signal.aborted) setStats(false);
            });
        return () => controller.abort();
    }, [attempt]);

    return (
        <section className="sx-footer-stats" aria-label="Datenbankstatistik">
            <div className="sx-footer-data">
                <FiDatabase aria-hidden />
                <div>
                    <h2>Datenbank</h2>
                    {stats && <time dateTime={stats.asOf}>Stand {when.format(new Date(stats.asOf))} Uhr</time>}
                    {stats === null && <span role="status">Zahlen werden geladen …</span>}
                    {stats === false && <span role="status">Zahlen nicht verfügbar</span>}
                </div>
            </div>
            {stats && (
                <dl>
                    <div>
                        <dt>
                            <FiUsers aria-hidden />
                            {stats.profiles === 1 ? 'Spielerprofil' : 'Spielerprofile'}
                        </dt>
                        <dd>{integer.format(stats.profiles)}</dd>
                    </div>
                    <div>
                        <dt>
                            <FiLayers aria-hidden />
                            {stats.textures === 1 ? 'Einzigartige Skin-Textur' : 'Einzigartige Skin-Texturen'}
                        </dt>
                        <dd>{integer.format(stats.textures)}</dd>
                    </div>
                </dl>
            )}
            {stats === false && (
                <button
                    type="button"
                    className="sx-btn sx-btn--secondary sx-btn--sm"
                    onClick={() => setAttempt((n) => n + 1)}
                >
                    Erneut versuchen
                </button>
            )}
            <button
                type="button"
                className="sx-btn sx-btn--ghost sx-footer-top"
                onClick={() => {
                    window.scrollTo({
                        top: 0,
                        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
                    });
                    document.querySelector('nav[aria-label="Hauptnavigation"] a')?.focus({ preventScroll: true });
                }}
            >
                <span>Nach oben</span>
                <FiArrowUp aria-hidden />
            </button>
        </section>
    );
}

export default function Footer() {
    return (
        <footer className="sx-footer">
            <div className="sx-footer-inner">
                <DatabaseStats />
                <div className="sx-footer-main">
                    <div className="sx-footer-brand">
                        <Link to="/" aria-label="SeriuxMod Startseite">
                            <img src="/seriuxmod-wordmark.png" alt="SeriuxMod" width="180" height="52" />
                        </Link>
                        <SystemStatus />
                        <a href="https://github.com/seriuxmod" target="_blank" rel="noopener noreferrer">
                            <FiGithub aria-hidden /> GitHub <FiArrowUpRight aria-hidden />
                        </a>
                    </div>
                    {columns.map(([title, links]) => (
                        <nav key={title} aria-label={title}>
                            <h2>{title}</h2>
                            {links.map(([label, path]) => (
                                <Link key={path} to={path}>
                                    {label}
                                </Link>
                            ))}
                        </nav>
                    ))}
                </div>
                <div className="sx-footer-bottom">
                    <div>
                        <b>© {new Date().getFullYear()} SeriuxMod</b>
                        <span>
                            Kein offizielles Minecraft-Produkt. Nicht mit Mojang Studios oder Microsoft verbunden.
                        </span>
                    </div>
                    <nav aria-label="Rechtliches">
                        <Link to="/disclosure">Impressum</Link>
                        <Link to="/privacy">Datenschutz</Link>
                        <Link to="/terms">Nutzungsbedingungen</Link>
                    </nav>
                </div>
            </div>
        </footer>
    );
}
