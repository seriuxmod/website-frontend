export function historyMetrics(points) {
    let samples = 0, reachable = 0, responseTime = 0, maintenanceSamples = 0;
    for (const point of points) {
        if (!point) continue;
        samples += point.samples;
        reachable += point.reachable;
        responseTime += point.responseTimeSumMs;
        maintenanceSamples += point.maintenanceSamples;
    }
    return {
        samples, reachable, maintenanceSamples,
        availability: samples ? reachable / samples : null,
        latency: reachable ? responseTime / reachable : null
    };
}

export function historyRows(history, days) {
    const end = Date.parse(history.generatedAt);
    const step = history.bucketSeconds * 1000;
    if (!history.services.length) return [];
    if (!Number.isFinite(end) || step !== (days === 1 ? 3_600_000 : 86_400_000)) throw new Error('Unbekannter Messzeitraum');
    const count = days === 1 ? 24 : days;
    const first = Math.floor(end / step) * step - (count - 1) * step;
    const tick = new Intl.DateTimeFormat('de-DE', {
        timeZone: 'UTC', day: '2-digit', month: '2-digit', ...(days === 1 && { hour: '2-digit', minute: '2-digit' })
    });
    const dates = Array.from({ length: count }, (_, i) => {
        const timestamp = first + i * step;
        return { timestamp, label: tick.format(timestamp) };
    });
    return history.services.map(service => {
        const lookup = new Map(service.points.map(point => [Date.parse(point.startsAt), point]));
        const points = dates.map(date => lookup.get(date.timestamp));
        return {
            service, totals: historyMetrics(points),
            buckets: dates.map(({ label }, index) => ({ label, ...historyMetrics([points[index]]) }))
        };
    });
}
