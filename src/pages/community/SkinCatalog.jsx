import PageHero from '../../components/PageHero.jsx';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    FaArrowLeft,
    FaArrowRight,
    FaArrowRotateRight,
    FaCircleExclamation,
    FaCube,
    FaLock,
    FaShirt,
    FaSpinner
} from 'react-icons/fa6';
import { skinApi } from '../../lib/skinApi.js';
import LocalSkinViewer from '../../components/LocalSkinViewer.jsx';
import SkinTexturePreview from '../../components/SkinTexturePreview.jsx';
import './skin-catalog.css';

function CatalogContent({ loading, error, items, retry }) {
    if (loading)
        return (
            <div className="sx-catalog-notice" role="status">
                <FaSpinner className="motion-safe:animate-spin" aria-hidden="true" /> Skins werden geladen …
            </div>
        );
    if (error)
        return (
            <div className="sx-catalog-notice" role="alert">
                <FaCircleExclamation aria-hidden="true" />
                <h3>Die Skins konnten nicht geladen werden</h3>
                <p>{error}</p>
                <p>Die Vorschau für deine eigene PNG funktioniert weiterhin.</p>
                <button type="button" className="sx-btn sx-btn--secondary sx-btn--sm" onClick={retry}>
                    <FaArrowRotateRight aria-hidden="true" /> Erneut versuchen
                </button>
            </div>
        );
    if (!items.length)
        return (
            <div className="sx-catalog-notice" role="status">
                <FaShirt aria-hidden="true" />
                <h3>Noch keine Skins veröffentlicht</h3>
                <p>Hier findest du die ersten Skins, sobald sie verfügbar sind.</p>
            </div>
        );
    return (
        <ul className="sx-catalog-grid">
            {items.map((texture) => (
                <li key={texture.textureId}>
                    <SkinTexturePreview texture={texture} />
                    <p>
                        {texture.width} × {texture.height} Pixel
                    </p>
                </li>
            ))}
        </ul>
    );
}

export default function SkinCatalog() {
    const [viewerOpen, setViewerOpen] = useState(false);
    const [cursors, setCursors] = useState(['']);
    const [retry, setRetry] = useState(0);
    const [state, setState] = useState({ loading: true });
    const cursor = cursors[cursors.length - 1];

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        setState({ loading: true });
        skinApi
            .list(cursor, 12, signal)
            .then((data) => {
                if (!signal.aborted) setState({ data, loading: false });
            })
            .catch((error) => {
                if (!signal.aborted)
                    setState({ error: error?.message || 'Bitte versuche es später erneut.', loading: false });
            });
        return () => controller.abort();
    }, [cursor, retry]);

    const next = state.data?.nextCursor;

    return (
        <main className="sx-catalog">
            <PageHero
                eyebrow="Community"
                title={
                    <>
                        Skin-<span>Bibliothek</span>
                    </>
                }
                description="Dreh deinen Minecraft-Skin in 3D, probiere beide Armbreiten aus und sieh dir an, wie er beim Gehen aussieht."
                illustration="skin"
            >
                <button
                    className="sx-btn sx-btn--primary sx-btn--lg"
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => setViewerOpen(true)}
                >
                    <FaCube aria-hidden="true" /> Eigenen Skin ansehen
                </button>
                <p className="sx-catalog-privacy">
                    <FaLock aria-hidden="true" /> Deine PNG bleibt auf deinem Gerät.
                </p>
            </PageHero>
            <div className="sx-catalog-wrap">
                <section aria-labelledby="skin-gallery-title" className="sx-catalog-gallery">
                    <header>
                        <h2 id="skin-gallery-title">Skin-Texturen entdecken</h2>
                        <Link to="/community/feedback" className="sx-btn sx-btn--ghost sx-btn--sm">
                            Feedback <FaArrowRight aria-hidden="true" />
                        </Link>
                    </header>
                    <CatalogContent
                        loading={state.loading}
                        error={state.error}
                        items={state.data?.items ?? []}
                        retry={() => setRetry((value) => value + 1)}
                    />
                    {(cursors.length > 1 || next) && (
                        <nav aria-label="Seiten der Skin-Bibliothek">
                            <button
                                className="sx-btn sx-btn--secondary sx-btn--sm"
                                type="button"
                                disabled={state.loading || cursors.length < 2}
                                onClick={() => setCursors((values) => values.slice(0, -1))}
                            >
                                <FaArrowLeft aria-hidden="true" /> Zurück
                            </button>
                            <span>Seite {cursors.length}</span>
                            <button
                                className="sx-btn sx-btn--secondary sx-btn--sm"
                                type="button"
                                disabled={state.loading || !next}
                                onClick={() => setCursors((values) => [...values, next])}
                            >
                                Weiter <FaArrowRight aria-hidden="true" />
                            </button>
                        </nav>
                    )}
                </section>
            </div>
            {viewerOpen && <LocalSkinViewer onClose={() => setViewerOpen(false)} />}
        </main>
    );
}
