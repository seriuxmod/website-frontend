import { useEffect, useState } from 'react';
import { statusApi } from '../../lib/statusAdminApi.js';
import { statusPresentation } from '../../lib/statusPresentation.js';
import StatusFlow from './StatusFlow.jsx';
import { AdminEmptyState, AdminPendingState, AdminUnavailableState } from './AdminUi.jsx';

// GetAdminSummary contains group totals. Individual probes (including non-Docker
// targets) come from GetSummary, keyed by region and monitor, not by replica.
function serviceGroups(groups, services) {
    const result = new Map();
    const key = (name, order) => JSON.stringify([name, order]);
    for (const group of groups) {
        result.set(key(group.name, group.order), { ...group, services: [] });
    }
    for (const service of services) {
        const id = key(service.group, service.groupOrder);
        // The two snapshots may straddle a configuration change.
        if (!result.has(id)) result.set(id, { name: service.group, order: service.groupOrder, services: [] });
        result.get(id).services.push(service);
    }
    return [...result.values()].sort((a, b) => a.order - b.order);
}

function Probe({ service }) {
    const { state, responseTimeMs } = service;
    const view = ['DOWN', 'MISSING'].includes(state)
        ? { label: 'Offline', text: 'text-red-300', dot: 'bg-red-400' }
        : statusPresentation(state);
    const timed = ['UP', 'DEGRADED'].includes(state) && Number.isFinite(responseTimeMs) && responseTimeMs >= 0;
    return (
        <li className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div className="min-w-0 flex-1 basis-36 [overflow-wrap:anywhere]">
                <b className="font-semibold text-zinc-100">{service.displayName || service.monitorId}</b>
                <span className="block text-xs text-zinc-400">{service.regionId}</span>
            </div>
            <div className="flex items-center gap-4 text-xs tabular-nums">
                <span className={`inline-flex items-center gap-2 font-semibold ${view.text}`}>
                    <i aria-hidden className={`h-2 w-2 rounded-full ${view.dot}`} />{view.label}
                </span>
                <span className="min-w-14 text-right text-zinc-300">
                    <span className="sr-only">Antwortzeit </span>
                    {timed ? `${responseTimeMs} ms` : '—'}
                </span>
            </div>
        </li>
    );
}

export function ServiceGroups({ groups, result, onRetry }) {
    const services = result?.services ?? [];
    const entries = serviceGroups(groups, services);
    return (
        <section aria-label="Überwachte Dienste" className="space-y-4">
            <h2 className="font-display text-xl font-bold">Überwachte Dienste</h2>
            {entries.length > 0 && (
                <div className="grid items-start gap-4 xl:grid-cols-2">
                    {entries.map(group => (
                        <article key={group.order + ':' + group.name}
                            className="min-w-0 rounded-[24px] border border-white/[.07] bg-[#111218] p-5 sm:px-6">
                            <h3 className="font-display text-lg font-bold [overflow-wrap:anywhere]">{group.name || 'Weitere Dienste'}</h3>
                            {group.monitoredServices > 0 && (
                                <p className="mt-1 text-xs tabular-nums text-zinc-400">
                                    {group.healthyServices}/{group.monitoredServices} Prüfungen erfolgreich
                                    {Number.isFinite(group.averageResponseTimeMs) && group.averageResponseTimeMs >= 0
                                        && (group.healthyServices > 0 || group.averageResponseTimeMs > 0)
                                        && ` · Ø ${group.averageResponseTimeMs} ms`}
                                </p>
                            )}
                            {group.services.length > 0 ? (
                                <ul className="mt-4 divide-y divide-white/[.06] border-t border-white/[.07]">
                                    {group.services.map(service => (
                                        <Probe key={service.regionId + ':' + service.monitorId} service={service} />
                                    ))}
                                </ul>
                            ) : services.length > 0 && <p className="mt-3 text-xs text-zinc-400">Keine Einzelwerte für diese Gruppe.</p>}
                        </article>
                    ))}
                </div>
            )}
            {!result ? <AdminPendingState compact title="Messwerte werden geladen" />
                : result.failed ? <AdminUnavailableState title="Einzelmessungen nicht verfügbar" onRetry={onRetry} />
                    : !services.length && <AdminEmptyState title="Keine Einzelmessungen" text="Der Statusdienst meldet aktuell keine einzelnen Prüfziele." />}
        </section>
    );
}

export default function AdminServiceHealth({ snapshot }) {
    const [result, setResult] = useState(null);
    const [retry, setRetry] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        statusApi.summary(controller.signal).then(({ services }) => {
            if (!controller.signal.aborted) setResult({ services });
        }).catch(() => {
            if (!controller.signal.aborted) setResult({ failed: true });
        });
        return () => controller.abort();
    }, [snapshot, retry]);

    return (
        <>
            <StatusFlow services={result?.services ?? []} />
            <ServiceGroups groups={snapshot.groups} result={result}
                onRetry={() => { setResult(null); setRetry(current => current + 1); }} />
        </>
    );
}
