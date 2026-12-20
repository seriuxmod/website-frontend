import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { FiArrowRight, FiCompass } from 'react-icons/fi';
import useScrollReveal from '../../hooks/useScrollReveal.js';
import LibraryBackdrop from '../../components/LibraryBackdrop.jsx';
import StoreShelf from './StoreShelf.jsx';
import HubSearch from './HubSearch.jsx';
import CommunityUpdates from './CommunityUpdates.jsx';
import './home-redesign.css';

const LocalSkinViewer = lazy(() => import('../../components/LocalSkinViewer.jsx'));

// Keep bookmarks from the former sections working after the split.
const legacyLinks = new Map([
    ['#features', '/client'],
    ['#faq', '/client#faq'],
    ['#blog', '/community/blog'],
    ['#community', '/community']
]);

function Explore({ openViewer }) {
    return (
        <section id="discover" aria-labelledby="hub-discover-title">
            <div className="hub-heading">
                <h2 id="hub-discover-title">
                    <FiCompass aria-hidden /> Entdecken
                </h2>
                <Link to="/community/skins" className="hub-link">
                    Skin-Bibliothek <FiArrowRight />
                </Link>
            </div>
            <div className="hub-tiles">
                <button
                    type="button"
                    className="sx-btn sx-btn--secondary hub-tile hub-skin"
                    onClick={openViewer}
                    aria-haspopup="dialog"
                >
                    <span>
                        <b>Skin-Viewer</b>
                        <small>Probiere deinen Skin in 3D aus.</small>
                        <FiArrowRight aria-hidden />
                    </span>
                </button>
                <Link to="/community/servers" className="hub-tile hub-servers">
                    <span>
                        <b>Serverliste</b>
                        <small>Speichere deine Favoriten.</small>
                        <FiArrowRight aria-hidden />
                    </span>
                </Link>
                <Link to="/store" className="hub-tile hub-shop">
                    <span>
                        <b>Shop</b>
                        <small>Cosmetics und Begleiter.</small>
                        <FiArrowRight aria-hidden />
                    </span>
                </Link>
            </div>
        </section>
    );
}

function Hero() {
    return (
        <section className="library-hero hub-hero" aria-labelledby="hub-title">
            <LibraryBackdrop intro />
            <div className="hub-wrap">
                <div className="hub-copy">
                    <h1 id="hub-title">
                        Dein Minecraft.
                        <br />
                        <span>Deine Community.</span>
                    </h1>
                    <p>
                        Lust auf eine Runde mit Freunden? Entdecke Spielerprofile und Skins oder finde in der
                        öffentlichen Serverliste einen neuen Treffpunkt für eure Partys und Clans.
                    </p>
                    <HubSearch inlineSubmit />
                </div>
            </div>
        </section>
    );
}

export default function Home() {
    const redirect = legacyLinks.get(useLocation().hash);
    const mainRef = useRef(null);
    const [viewer, setViewer] = useState(false);
    useScrollReveal(mainRef);
    useEffect(() => {
        document.title = 'SeriuxMod — Minecraft Client & Community';
    }, []);
    if (redirect) return <Navigate to={redirect} replace />;
    return (
        <main className="home-landing hub" id="top" tabIndex={-1} ref={mainRef}>
            <Hero />
            <div className="hub-wrap hub-overview">
                <Explore openViewer={() => setViewer(true)} />
                <CommunityUpdates />
                <StoreShelf />
            </div>
            {viewer && (
                <Suspense
                    fallback={
                        <div className="hub-opening" role="status">
                            Skin-Viewer wird geöffnet …
                        </div>
                    }
                >
                    <LocalSkinViewer onClose={() => setViewer(false)} />
                </Suspense>
            )}
        </main>
    );
}
