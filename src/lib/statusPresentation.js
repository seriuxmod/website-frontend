// A configured region is an operator identity, never inferred geography.
export function statusPresentation(status) {
    return ({
        UP: { label: 'Online', tone: 'emerald', dot: 'bg-emerald-400', text: 'text-emerald-300' },
        MAINTENANCE: { label: 'Wartung', tone: 'sky', dot: 'bg-sky-400', text: 'text-sky-300' },
        PAUSED: { label: 'Pausiert', tone: 'sky', dot: 'bg-sky-400', text: 'text-sky-300' },
        DEGRADED: { label: 'Eingeschränkt', tone: 'orange', dot: 'bg-amber-400', text: 'text-amber-300' },
        CRITICAL: { label: 'Störung', tone: 'red', dot: 'bg-red-400', text: 'text-red-300' }
    })[status] ?? { label: 'Unbekannt', tone: 'sky', dot: 'bg-zinc-500', text: 'text-zinc-400' };
}
