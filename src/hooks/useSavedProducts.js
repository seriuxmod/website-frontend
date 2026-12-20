import { useEffect, useState } from 'react';

// Only public catalog IDs, never prices, account data or cart contents.
const KEY = 'seriuxmod.saved-products.v1';

function read() {
    try {
        const ids = JSON.parse(localStorage.getItem(KEY) ?? '[]');
        if (Array.isArray(ids) && ids.every((id) => typeof id === 'string')) return new Set(ids);
    } catch {
        /* Storage may be disabled in private mode. */
    }
    return null;
}

export default function useSavedProducts() {
    const [ids, setIds] = useState(read);
    useEffect(() => {
        const sync = (event) => {
            if (event.key === KEY || event.key === null) setIds(read());
        };
        window.addEventListener('storage', sync);
        return () => window.removeEventListener('storage', sync);
    }, []);

    function toggle(id) {
        const next = read();
        if (!next) return setIds(null);
        const key = String(id);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        try {
            if (next.size) localStorage.setItem(KEY, JSON.stringify([...next]));
            else localStorage.removeItem(KEY);
            setIds(next);
        } catch {
            setIds(null);
        }
    }

    return { available: !!ids, has: (id) => !!ids?.has(String(id)), toggle };
}
