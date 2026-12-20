// Source references point at public server profiles. No third-party requests while browsing.
export async function loadDirectory() {
    const { default: snapshot } = await import('../data/server-directory.json');
    return snapshot;
}

export const initial = ({ name }) => (/^[a-z]/i.test(name) ? name[0].toUpperCase() : '#');

export function filterDirectory(entries, { q = '', letter = '', mode = '' } = {}) {
    const term = q
        .trim()
        .toLowerCase()
        .replace(/:25565$/, '');
    return entries.filter((entry) => {
        if (letter && initial(entry) !== letter) return false;
        if (mode && !entry.tags?.includes(mode)) return false;
        return (
            !term ||
            [entry.name, entry.address, ...(entry.tags || [])].some((value) => value.toLowerCase().includes(term))
        );
    });
}

export function mergeServerHits(live, imported, limit) {
    const byAddress = new Map();
    for (const entry of [...live, ...imported]) {
        const key = entry.address
            ?.trim()
            .toLowerCase()
            .replace(/:25565$/, '');
        if (key && !byAddress.has(key)) byAddress.set(key, entry);
    }
    return [...byAddress.values()].slice(0, limit);
}
