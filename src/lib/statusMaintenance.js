const DAY_MS = 86_400_000;

export function localMinute(timestamp) {
    const date = new Date(timestamp);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function localTime(value, original) {
    // Preserve the original instant across an unchanged DST overlap or minute rounding.
    if (original && value === localMinute(original)) return new Date(original);
    const date = new Date(value);
    if (!Number.isFinite(date.getTime()) || localMinute(date) !== value) {
        throw new Error('Bitte gib einen gültigen Zeitpunkt in deiner lokalen Zeitzone an.');
    }
    return date;
}

export function toggleScope(ids, selected, scopes) {
    if (ids.includes(selected.id)) return ids.filter(id => id !== selected.id);
    if (selected.kind === 'ALL') return [selected.id];
    const all = scopes.find(scope => scope.kind === 'ALL');
    return [...ids.filter(id => id !== all?.id), selected.id];
}

export function maintenanceRequest(draft, values, scopes, now = Date.now()) {
    const title = values.title.trim();
    const description = values.description.trim();
    if (!title || title.length > 120) throw new Error('Bitte gib einen Titel mit maximal 120 Zeichen an.');
    if (description.length > 1500) throw new Error('Die Beschreibung darf höchstens 1.500 Zeichen enthalten.');
    const { scopeIds } = values;
    if (!scopeIds.length || scopeIds.length > 64) throw new Error('Bitte wähle zwischen 1 und 64 Bereichen aus.');
    if (scopeIds.some(id => !scopes.some(scope => scope.id === id))) {
        throw new Error('Ein gewählter Bereich ist nicht mehr verfügbar. Bitte prüfe die Auswahl.');
    }
    if (scopeIds.length > 1 && scopes.some(scope => scope.kind === 'ALL' && scopeIds.includes(scope.id))) {
        throw new Error('Die gesamte Plattform umfasst bereits alle Bereiche.');
    }
    const active = draft.state === 'ACTIVE';
    const start = active ? new Date(draft.startsAt)
        : values.immediate ? null : localTime(values.start, draft.startsAt);
    const end = localTime(values.end, draft.endsAt);
    if (!active && start && start.getTime() <= now) throw new Error('Wähle einen künftigen Beginn oder „Sofort beginnen“.');
    if (start && start.getTime() > now + 365 * DAY_MS) throw new Error('Die Wartung kann höchstens 365 Tage im Voraus angekündigt werden.');
    const startTime = start?.getTime() ?? now;
    if (end.getTime() <= Math.max(now, startTime)) throw new Error('Das Ende muss nach dem Beginn und in der Zukunft liegen.');
    if (end.getTime() - startTime > 90 * DAY_MS) throw new Error('Eine Wartung darf höchstens 90 Tage dauern.');
    return {
        id: draft.id, expectedRevision: draft.revision, title, description, scopeIds,
        startsAt: start?.toISOString(), endsAt: end.toISOString()
    };
}

export function liveMaintenance(windows) {
    return windows.filter(item => ['SCHEDULED', 'ACTIVE'].includes(item.state))
        .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}
