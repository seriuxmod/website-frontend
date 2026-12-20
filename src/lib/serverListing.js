import { filterDirectory } from './serverDirectory.js';

export const batchSize = 20;
export const number = (value) => (value == null ? '–' : value.toLocaleString('de-DE'));

export function enrichEntries(entries, stats, languages) {
    return entries.map((entry) => {
        const { address } = entry;
        const extra = stats.highlights[address] || stats.reference.rows[address];
        return {
            ...entry,
            ...extra,
            tags: [...new Set([...(extra?.tags || []), ...(entry.tags || [])])],
            languages: languages[address] || [],
            online: stats.online[address],
            change: stats.weeklyChange[address] ?? extra?.change
        };
    });
}

export function counts(entries, field) {
    const totals = new Map();
    for (const entry of entries) {
        for (const key of entry[field]) totals.set(key, (totals.get(key) || 0) + 1);
    }
    return [...totals].sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'de'));
}

export function rankedServers(entries, { q, mode, language, online, partners, sort, pins }) {
    const metric = sort === 'rating' ? 'rating' : sort === 'trend' ? 'change' : 'online';
    return filterDirectory(entries, { q, mode })
        .filter(
            (entry) =>
                (!language || entry.languages.includes(language)) &&
                (!online || entry.online > 0) &&
                (!partners || entry.partner === true) &&
                (!pins || pins.includes(entry.address))
        )
        .sort((a, b) => {
            if (a[metric] == null || b[metric] == null) return Number(a[metric] == null) - Number(b[metric] == null);
            return b[metric] - a[metric] || (b.online ?? -1) - (a.online ?? -1);
        });
}

export function shownCount(page, total) {
    const n = Number(page);
    const batches = Number.isSafeInteger(n) && n > 0 ? n : 1;
    return Math.min(total, batches * batchSize);
}
