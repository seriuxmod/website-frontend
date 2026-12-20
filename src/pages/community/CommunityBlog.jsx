import LibraryBackdrop from '../../components/LibraryBackdrop.jsx';
import PageHero from '../../components/PageHero.jsx';
import { useEffect, useState } from 'react';
import { FiAlertCircle, FiArrowLeft, FiArrowRight, FiArrowUpRight, FiRefreshCw, FiRss } from 'react-icons/fi';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import usePageTitle from '../../hooks/usePageTitle.js';
import { blogApi } from '../../lib/communityApi';
import { UserIdentity } from '../forum/ForumComponents';
import './community-blog.css';

const pageSize = 12;
const overview = '/community/blog';
const date = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

function pageNumber(value) {
    const page = Number(value);
    return Number.isInteger(page) && page > 0 && page <= Math.floor(2147483647 / pageSize) ? page : 1;
}

function pageUrl(page) {
    return page > 1 ? overview + '?page=' + page : overview;
}

function PublicationDate({ post }) {
    const timestamp = post.publishedAt || post.createdAt;
    if (!timestamp || !Number.isFinite(Date.parse(timestamp))) return null;
    return <time dateTime={timestamp}>{date.format(new Date(timestamp))}</time>;
}

function Cover({ src }) {
    const [failed, setFailed] = useState(false);
    if (!src || failed) return null;
    return <img alt="" loading="lazy" src={src} referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

function BlogOverview({ data, page }) {
    // The old CMS included placeholder entries in the published feed.
    const posts = data.items.filter(
        (post) =>
            post.status === 'PUBLISHED' &&
            post.slug?.trim() &&
            post.title?.trim() &&
            !/^(?:test|testbeitrag|testdatensatz(?:\s+.*)?)$/i.test(post.title.trim())
    );
    const pages = Math.ceil(data.total / (data.size || pageSize));
    if (page > 1 && page > pages) {
        return (
            <div className="community-blog__notice" role="status">
                <p>Diese Seite ist nicht mehr verfügbar.</p>
                <Link className="sx-btn sx-btn--secondary" to={overview}>
                    Zur ersten Seite
                </Link>
            </div>
        );
    }
    return (
        <>
            {posts.length ? (
                <ul className="community-blog__list">
                    {posts.map((post) => (
                        <li key={post.slug}>
                            <Link
                                className="community-blog__entry"
                                to={overview + '/' + encodeURIComponent(post.slug)}
                                state={{ blogPage: page }}
                            >
                                <Cover src={post.thumbnailUrl} />
                                <div>
                                    <PublicationDate post={post} />
                                    <h2>{post.title}</h2>
                                    {post.excerpt && <p>{post.excerpt}</p>}
                                </div>
                                <FiArrowUpRight aria-hidden />
                            </Link>
                        </li>
                    ))}
                </ul>
            ) : (
                <div className="community-blog__notice" role="status">
                    <FiRss aria-hidden />
                    <h2>{pages > 1 ? 'Keine Beiträge auf dieser Seite' : 'Noch keine Beiträge veröffentlicht'}</h2>
                    {pages <= 1 && (
                        <Link className="sx-btn sx-btn--secondary" to="/forum">
                            Zum Forum <FiArrowRight aria-hidden />
                        </Link>
                    )}
                </div>
            )}
            {pages > 1 && (
                <nav aria-label="Blogseiten" className="community-blog__pages">
                    {page > 1 && (
                        <Link className="sx-btn sx-btn--secondary sx-btn--sm" rel="prev" to={pageUrl(page - 1)}>
                            <FiArrowLeft aria-hidden /> Zurück
                        </Link>
                    )}
                    <span>
                        Seite {page} von {pages}
                    </span>
                    {page < pages && (
                        <Link className="sx-btn sx-btn--secondary sx-btn--sm" rel="next" to={pageUrl(page + 1)}>
                            Weiter <FiArrowRight aria-hidden />
                        </Link>
                    )}
                </nav>
            )}
        </>
    );
}

function BlogArticle({ post }) {
    usePageTitle(`${post.title} · SeriuxMod Blog`);
    return (
        <article className="community-blog__article">
            <h1>{post.title}</h1>
            <div className="community-blog__byline">
                {post.authorUserId && <UserIdentity playerId={post.authorUserId} compact linked />}
                <PublicationDate post={post} />
            </div>
            <Cover src={post.thumbnailUrl} />
            {post.excerpt && <p>{post.excerpt}</p>}
            <div className="community-blog__body">{post.content}</div>
        </article>
    );
}

function BlogContent({ page, slug }) {
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState(null);

    useEffect(() => {
        let active = true;
        const request = slug
            ? blogApi.bySlug(slug)
            : blogApi.list({ page: page - 1, size: pageSize, status: 'PUBLISHED' });
        request
            .then((data) => {
                if (active) setResult({ data });
            })
            .catch((error) => {
                if (active) setResult({ missing: slug && error.status === 404 });
            });
        return () => {
            active = false;
        };
    }, [slug, page, attempt]);

    if (!result)
        return (
            <p className="community-blog__notice" role="status">
                {slug ? 'Beitrag wird geladen …' : 'Beiträge werden geladen …'}
            </p>
        );
    if (result.missing) return <h1 className="community-blog__notice">Beitrag nicht gefunden</h1>;
    if (!result.data)
        return (
            <div className="community-blog__notice" role="alert">
                <FiAlertCircle aria-hidden />
                <p>
                    {slug ? 'Der Beitrag konnte nicht geladen werden.' : 'Die Beiträge konnten nicht geladen werden.'}
                </p>
                <button
                    type="button"
                    className="sx-btn sx-btn--secondary"
                    onClick={() => {
                        setResult(null);
                        setAttempt(attempt + 1);
                    }}
                >
                    <FiRefreshCw aria-hidden /> Erneut versuchen
                </button>
            </div>
        );
    return slug ? <BlogArticle post={result.data} /> : <BlogOverview data={result.data} page={page} />;
}

export default function CommunityBlog() {
    const { slug } = useParams();
    usePageTitle(slug ? null : 'Blog · SeriuxMod');
    const [params] = useSearchParams();
    const { state } = useLocation();
    const page = pageNumber(slug ? state?.blogPage : params.get('page'));

    useEffect(() => {
        // App-wide scroll restoration only handles changes to pathname and hash.
        if (!slug) window.scrollTo(0, 0);
    }, [page, slug]);

    return (
        <main className={slug ? 'community-blog library-detail' : 'community-blog'}>
            {slug ? (
                <LibraryBackdrop />
            ) : (
                <PageHero
                    eyebrow={
                        <Link to="/" className="community-blog__back">
                            <FiArrowLeft aria-hidden /> Startseite
                        </Link>
                    }
                    title={
                        <>
                            SeriuxMod <span>Blog</span>
                        </>
                    }
                    description="Neuigkeiten, Updates und Einblicke hinter die Kulissen von SeriuxMod."
                />
            )}
            <div className={slug ? 'community-blog__reader' : 'community-blog__overview'}>
                {slug && (
                    <Link to={pageUrl(page)} className="community-blog__back">
                        <FiArrowLeft aria-hidden /> Alle Beiträge
                    </Link>
                )}
                <BlogContent key={slug ? 'post-' + slug : page} slug={slug} page={page} />
            </div>
        </main>
    );
}
