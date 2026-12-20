import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiArrowUpRight, FiMessageCircle, FiRss } from 'react-icons/fi';
import { blogApi } from '../../lib/communityApi.js';
import { forumApi } from '../../lib/forumApi.js';

const date = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
const feeds = [
    {
        title: 'Neuigkeiten',
        to: '/community/blog',
        more: 'Zum Blog',
        icon: FiRss,
        load: () => blogApi.list({ size: 12, status: 'PUBLISHED' }),
        url: (post) => '/community/blog/' + encodeURIComponent(post.slug)
    },
    {
        title: 'Im Forum',
        to: '/forum',
        more: 'Zum Forum',
        icon: FiMessageCircle,
        load: () => forumApi.latest(0, 3),
        url: (topic) => '/forum/topic/' + encodeURIComponent(topic.id)
    }
];

function Feed({ feed }) {
    const [entries, setEntries] = useState(null);
    const [retry, setRetry] = useState(0);
    const Icon = feed.icon;

    useEffect(() => {
        let current = true;
        setEntries(null);
        feed.load()
            .then(({ items }) => {
                // Do not surface placeholder publications from the old CMS in the public highlights.
                if (current)
                    setEntries(
                        items.filter(
                            (item) =>
                                item.title?.trim() &&
                                !/^(?:test|testbeitrag|testdatensatz(?:\s+.*)?)$/i.test(item.title.trim())
                        )
                    );
            })
            .catch(() => {
                if (current) setEntries(false);
            });
        return () => {
            current = false;
        };
    }, [feed, retry]);

    return (
        <div className="hub-feed" data-reveal>
            <div className="hub-heading">
                <h2>
                    <Icon aria-hidden />
                    {feed.title}
                </h2>
                <Link className="hub-link" to={feed.to}>
                    {feed.more} <FiArrowRight />
                </Link>
            </div>
            {entries === null && <p role="status">Beiträge werden geladen …</p>}
            {entries === false && (
                <p role="alert">
                    Beiträge sind gerade nicht erreichbar.
                    <button
                        className="sx-btn sx-btn--secondary sx-btn--sm"
                        type="button"
                        onClick={() => setRetry(retry + 1)}
                    >
                        Erneut versuchen
                    </button>
                </p>
            )}
            {entries?.length === 0 && <p>Noch keine öffentlichen Beiträge.</p>}
            {entries && (
                <ul>
                    {entries.slice(0, 3).map((item) => {
                        const stamp = item.publishedAt || item.lastReplyAt || item.createdAt;
                        return (
                            <li key={item.id}>
                                <Link to={feed.url(item)}>
                                    {item.thumbnailUrl && (
                                        <img
                                            src={item.thumbnailUrl}
                                            alt=""
                                            width="90"
                                            height="56"
                                            loading="lazy"
                                            decoding="async"
                                            referrerPolicy="no-referrer"
                                            onError={(event) => {
                                                event.currentTarget.hidden = true;
                                            }}
                                        />
                                    )}
                                    <span>
                                        {stamp && <time dateTime={stamp}>{date.format(new Date(stamp))}</time>}
                                        <b>{item.title}</b>
                                    </span>
                                    <FiArrowUpRight aria-hidden />
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}

export default function CommunityUpdates() {
    return (
        <section className="hub-section" aria-label="Community">
            <div className="hub-updates">
                {feeds.map((feed) => (
                    <Feed key={feed.title} feed={feed} />
                ))}
            </div>
            <div className="hub-social" id="social">
                <Link to="/friends">Freunde</Link>
                <Link to="/party">Partys</Link>
                <Link to="/chat">Chat</Link>
                <Link to="/clans">Clans</Link>
                <Link to="/community/feedback">
                    Ideen & Feedback <FiArrowUpRight />
                </Link>
            </div>
        </section>
    );
}
