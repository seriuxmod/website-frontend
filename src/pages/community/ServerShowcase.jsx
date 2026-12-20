import { Link } from 'react-router-dom';
import { FiArrowUpRight } from 'react-icons/fi';
import { FaStar, FaStarHalfStroke } from 'react-icons/fa6';
import { number } from '../../lib/serverListing.js';
import ServerMark from './ServerMark.jsx';
import { Delta, ModeTags } from './ServerButtons.jsx';

export function Highlights({ servers, select }) {
    return (
        <section className="server-highlights" aria-label="Ausgewählte Server mit Laby-Bewertungen">
            {servers.map((server) => (
                <button
                    key={server.address}
                    type="button"
                    className="sx-btn sx-btn--ghost server-highlight"
                    onClick={() => select(server)}
                    aria-label={server.name + ' in der Liste anzeigen'}
                >
                    <span className="server-highlight__identity">
                        <ServerMark server={server} />
                        <span>
                            <strong>{server.name}</strong>
                            <code>{server.address}</code>
                        </span>
                    </span>
                    <span className="server-highlight__numbers">
                        <span>
                            <b>
                                <span className="server-stars" aria-hidden>
                                    {[1, 2, 3, 4, 5].map((i) =>
                                        i <= server.rating + 0.25 ? <FaStar key={i} /> : <FaStarHalfStroke key={i} />
                                    )}
                                </span>
                                {server.rating.toFixed(2)}
                            </b>
                            <small>{number(server.votes)} Bewertungen</small>
                        </span>
                        <span>
                            <b>{number(server.online)}</b>
                            <small>Spieler online</small>
                        </span>
                    </span>
                    <ModeTags
                        tags={server.tags.slice(0, server.tags.slice(0, 3).join('').length > 20 ? 2 : 3)}
                        max={3}
                    />
                </button>
            ))}
        </section>
    );
}

export function ServerSidebar({ trending, stats, select }) {
    const { peak, reference } = stats;
    const max = Math.max(...reference.relativeHours);
    return (
        <aside className="server-aside" aria-label="Serverstatistik und Kontakt">
            <section>
                <h3>Im Aufwind diese Woche</h3>
                {trending.map((server) => (
                    <button
                        className="sx-btn sx-btn--ghost server-riser"
                        key={server.address}
                        onClick={() => select(server)}
                    >
                        <ServerMark server={server} />
                        <span>
                            {server.name}
                            <small>{number(server.online)} online</small>
                        </span>
                        <Delta change={server.change} />
                    </button>
                ))}
            </section>
            <section>
                <h3>Prime Time</h3>
                <div
                    className="server-prime"
                    role="img"
                    aria-label="Ungefährer Tagesverlauf mit Höchststand um 20 Uhr UTC"
                >
                    <div>
                        {reference.relativeHours.map((value, i) => (
                            <i key={i} style={{ height: (value / max) * 100 + '%' }} data-peak={i === peak.hourUTC} />
                        ))}
                    </div>
                    <small>
                        {['00', '06', '12', '18', '24'].map((hour) => (
                            <span key={hour}>{hour}</span>
                        ))}
                    </small>
                </div>
                <p>
                    Der Höchststand im Laby-Verzeichnis lag bei rund {number(peak.players)} Spielern gegen{' '}
                    <strong>{peak.hourUTC} Uhr UTC</strong>.
                </p>
            </section>
            <section className="server-owners">
                <h3>Eigener Server?</h3>
                <p>
                    Du möchtest deinen Server bei SeriuxMod vorstellen? Schick uns die Adresse, die Sprachen und deine
                    Spielmodi.
                </p>
                <Link className="sx-btn sx-btn--secondary sx-btn--sm" to="/community/feedback">
                    Server vorschlagen <FiArrowUpRight aria-hidden />
                </Link>
                <Link className="sx-btn sx-btn--secondary sx-btn--sm" to="/community/support">
                    Hilfe zum Eintrag <FiArrowUpRight aria-hidden />
                </Link>
            </section>
        </aside>
    );
}
