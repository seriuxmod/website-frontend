import LibraryBackdrop from '../../components/LibraryBackdrop.jsx';
import usePageTitle from '../../hooks/usePageTitle.js';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    FiArrowUpRight,
    FiCheck,
    FiChevronDown,
    FiLayers,
    FiMap,
    FiMessageSquare,
    FiMonitor,
    FiPlay
} from 'react-icons/fi';
import useScrollReveal from '../../hooks/useScrollReveal.js';
import ClientTools from '../home/ClientTools.jsx';
import '../home/home-redesign.css';
import './client.css';

const features = [
    {
        id: 'hud',
        title: 'HUD & Steuerung',
        icon: FiMonitor,
        heading: 'Alles an seinem Platz',
        copy: 'Verschiebe die Anzeigen in der Vorschau und probiere die Tasten aus. Im Client stellst du dein eigenes Layout ein.',
        items: [
            'Koordinaten, Ping und Rüstung anordnen',
            'Zoom und Sichtfeld einstellen',
            'Inventarplätze vor versehentlichem Verschieben schützen'
        ]
    },
    {
        id: 'chat',
        title: 'Chat',
        icon: FiMessageSquare,
        heading: 'Finde die richtige Nachricht',
        copy: 'Trenne den Serverchat von deiner Gruppe und finde Absprachen auch nach einer langen Runde wieder.',
        items: [
            'Chat-Tabs mit eigenen Regeln anlegen',
            'Verlauf der Sitzung durchsuchen',
            'Textvorlagen mit Tastenkürzeln senden'
        ]
    },
    {
        id: 'map',
        title: 'Karte & Replay',
        icon: FiMap,
        heading: 'Zurück zum Lieblingsort',
        copy: 'Setze im Spiel einen Wegpunkt für deine Basis. Mit dem Portalrechner findest du schon jetzt die passenden Koordinaten im Nether.',
        items: [
            'Wegpunkte nach Welt und Dimension ordnen',
            'Screenshots und Clips lokal sammeln',
            'Replays bearbeiten und als Video exportieren'
        ]
    },
    {
        id: 'setup',
        title: 'Launcher',
        icon: FiPlay,
        heading: 'Dein Setup für die nächste Runde',
        copy: 'Wähle im Launcher deine Minecraft-Version. Im Spiel kannst du zwischen Profilen wechseln und deine Module anpassen.',
        items: [
            'Versionen im Launcher verwalten',
            'Module im Client konfigurieren',
            'Zwischen Minecraft- und SeriuxMod-Design wechseln'
        ]
    }
];

function FeatureOverview() {
    const [active, setActive] = useState(0);
    const feature = features[active];
    return (
        <section id="features" className="hub-section hub-client" aria-labelledby="hub-client-title">
            <div className="hub-heading">
                <h2 id="hub-client-title">
                    <FiLayers aria-hidden /> Module &amp; Erweiterungen
                </h2>
                <a className="hub-link" href="#faq">
                    Häufige Fragen <FiChevronDown aria-hidden />
                </a>
            </div>
            <div className="hub-categories" role="group" aria-label="Client-Funktionen">
                {features.map(({ title, icon: Icon }, index) => (
                    <button
                        key={title}
                        type="button"
                        className="sx-btn sx-btn--secondary"
                        onClick={() => setActive(index)}
                        aria-pressed={index === active}
                        aria-controls="hub-feature hub-tools"
                    >
                        <Icon aria-hidden />
                        {title}
                    </button>
                ))}
            </div>
            <div className="hub-tour" data-reveal>
                <div id="hub-feature" aria-live="polite">
                    <h3>{feature.heading}</h3>
                    <p>{feature.copy}</p>
                    <ul>
                        {feature.items.map((item) => (
                            <li key={item}>
                                <FiCheck aria-hidden />
                                {item}
                            </li>
                        ))}
                    </ul>
                </div>
                <ClientTools active={feature.id} />
            </div>
            <p className="hub-footnote">
                Die verfügbaren Funktionen hängen von der Client-Version und den Regeln deines Servers ab.
            </p>
        </section>
    );
}

const questions = [
    [
        'Wo kann ich den Client herunterladen?',
        <>
            Der Download ist noch nicht freigeschaltet. Im <Link to="/community/blog">Blog</Link> findest du Neuigkeiten
            zum Client und zum Start der Alpha.
        </>
    ],
    [
        'Was kann ich ohne Konto nutzen?',
        'Du kannst öffentliche Profile aufrufen, den Skin-Viewer und die HUD-Vorschau ausprobieren, im Forum lesen und Server auf deinem Gerät merken. Für Freunde, Partys und Chats brauchst du ein SeriuxMod-Konto.'
    ],
    [
        'Ändert die 3D-Vorschau meinen Minecraft-Skin?',
        'Deine PNG-Datei bleibt im Browser. Die Vorschau lädt deinen Skin weder zu SeriuxMod hoch noch ändert sie dein Minecraft-Profil.'
    ],
    [
        'Was ist der Unterschied zwischen Launcher und Client?',
        'Im Launcher wählst du deine Spielversion und startest Minecraft. Im Client richtest du dein HUD, deine Spielhilfen und dein Aussehen ein.'
    ],
    [
        'Wo kann ich Ideen für SeriuxMod einbringen?',
        <>
            Diskutiere im <Link to="/forum">Forum</Link> mit anderen Spielern oder schicke deinen Vorschlag über den{' '}
            <Link to="/community/feedback">Feedback-Bereich</Link>.
        </>
    ]
];

function ClientFaq() {
    return (
        <section id="faq" data-reveal className="hub-section hub-faq" aria-labelledby="hub-faq-title">
            <div>
                <h2 id="hub-faq-title">Häufige Fragen</h2>
                <Link className="hub-link" to="/community/support">
                    Zum Support <FiArrowUpRight aria-hidden />
                </Link>
            </div>
            <div>
                {questions.map(([question, answer]) => (
                    <details key={question} name="questions">
                        <summary>
                            {question}
                            <FiChevronDown aria-hidden />
                        </summary>
                        <p>{answer}</p>
                    </details>
                ))}
            </div>
        </section>
    );
}

export default function Client() {
    const mainRef = useRef(null);
    useScrollReveal(mainRef);
    usePageTitle('SeriuxMod Client für Minecraft Java Edition');

    return (
        <main className="home-landing hub sx-client" ref={mainRef}>
            <header className="library-hero sx-client-intro">
                <LibraryBackdrop />
                <div className="hub-wrap">
                    <p className="sx-client-edition">Minecraft Java Edition</p>
                    <h1>
                        SeriuxMod <span>Client</span>
                    </h1>
                    <p className="sx-client-summary">
                        Richte dein HUD ein, filtere Chatnachrichten und berechne Portalkoordinaten direkt im Browser.
                    </p>
                    <div className="sx-client-actions">
                        <a className="sx-btn sx-btn--lg sx-btn--primary" href="#features">
                            Module entdecken <FiChevronDown aria-hidden />
                        </a>
                        <Link className="hub-link" to="/community/blog">
                            Neues zur Alpha <FiArrowUpRight aria-hidden />
                        </Link>
                    </div>
                </div>
            </header>
            <div className="hub-wrap">
                <FeatureOverview />
                <ClientFaq />
            </div>
        </main>
    );
}
