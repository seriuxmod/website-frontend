import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiCheck, FiCopy, FiStar } from 'react-icons/fi';
import { number } from '../../lib/serverListing.js';

export function CopyButton({ address }) {
    const [status, setStatus] = useState('');
    useEffect(() => {
        if (!status) return;
        const timer = setTimeout(() => setStatus(''), 3000);
        return () => clearTimeout(timer);
    }, [status]);

    async function copy(event) {
        const label = event.currentTarget.querySelector('code');
        try {
            await navigator.clipboard.writeText(address);
            setStatus('ok');
        } catch {
            const range = document.createRange();
            range.selectNodeContents(label);
            window.getSelection()?.removeAllRanges();
            window.getSelection()?.addRange(range);
            setStatus('manual');
        }
    }

    return (
        <button
            type="button"
            className="sx-btn sx-btn--ghost server-copy"
            aria-label={'Adresse kopieren ' + address}
            title={address + ' kopieren'}
            onClick={copy}
        >
            <code>{address}</code>
            {status === 'ok' ? <FiCheck aria-hidden /> : <FiCopy aria-hidden />}
            {status &&
                createPortal(
                    <span role="status" className="server-toast">
                        {status === 'ok' ? 'Adresse kopiert.' : 'Adresse markiert. Bitte manuell kopieren.'}
                    </span>,
                    document.body
                )}
        </button>
    );
}

export function FavoriteButton({ name, address, pinned, toggle }) {
    const label = pinned ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen';
    return (
        <button
            type="button"
            className="sx-btn sx-btn--ghost server-pin"
            onClick={() => toggle(address)}
            aria-pressed={pinned}
            aria-label={label + ' · ' + name}
            title={label}
        >
            <FiStar aria-hidden fill={pinned ? 'currentColor' : 'none'} />
        </button>
    );
}

const colors = ['#fa678b', '#9cd963', '#a58aff', '#44cce3', '#ffb54f', '#f779d0', '#58d6a5', '#69a4ff'];

export function ModeTags({ tags, max = 2 }) {
    if (!tags.length) return <span className="server-empty-value">–</span>;
    return (
        <span className="server-tags" title={tags.join(' · ')}>
            {tags.slice(0, max).map((tag) => (
                <span key={tag} style={{ '--dot': colors[(tag.length + tag.charCodeAt(0)) % colors.length] }}>
                    {tag}
                </span>
            ))}
            {tags.length > max && <small>+{tags.length - max}</small>}
        </span>
    );
}

export function Delta({ change }) {
    if (change == null) return <span className="server-empty-value">–</span>;
    return (
        <span className={change > 0 ? 'server-positive' : change < 0 ? 'server-negative' : ''}>
            {change > 0 ? '+' : ''}
            {number(change)}%
        </span>
    );
}
