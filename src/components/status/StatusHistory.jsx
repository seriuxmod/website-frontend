import { useState, useEffect } from 'react';
import { FaChevronDown } from 'react-icons/fa6';
import { statusApi } from '../../lib/statusAdminApi.js';
import { historyRows } from '../../lib/statusHistory.js';
import { AdminEmptyState, AdminPendingState, AdminUnavailableState } from '../admin/AdminUi.jsx';

const ranges = [[1, '24 Std.'], [7, '7 Tage'], [30, '30 Tage']];
const percentage = new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 2 });
const milliseconds = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
function availability(value) {
    if (value == null) return '—';
    // Keep an isolated outage visible even when the ratio would round to 100 %.
    if (value < 1 && value > 0.9999) return '> 99,99 %';
    if (value > 0 && value < 0.0001) return '< 0,01 %';
    return percentage.format(value);
}
const latency = value => value == null ? '—' : `${milliseconds.format(value)} ms`;

function segment(point) {
    if (!point.samples) return point.maintenanceSamples ? 'bg-sky-400' : 'bg-zinc-700';
    if (!point.reachable) return 'bg-red-400';
    return point.reachable === point.samples ? 'bg-emerald-400' : 'bg-amber-400';
}

function HistoryRow({ row }) {
    const { service, totals, buckets } = row;
    return (
        <details className="group py-4">
            <summary className="grid cursor-pointer list-none gap-3 rounded-lg outline-offset-4 lg:grid-cols-[minmax(0,1fr)_2fr_auto] lg:items-center lg:gap-6 [&::-webkit-details-marker]:hidden">
                <div className="min-w-0 [overflow-wrap:anywhere]">
                    <div className="text-sm font-bold text-white">{service.displayName || service.monitorId}</div>
                    <div className="mt-1 text-xs text-zinc-400">{[service.group, service.regionId].filter(Boolean).join(' · ')}</div>
                </div>
                <div>
                    <div aria-hidden="true" className="flex h-7 gap-0.5 sm:gap-1">
                        {buckets.map(point => (
                            <span key={point.label} className={`flex-1 rounded-sm ${segment(point)}`}
                                title={`${point.label} UTC · ${availability(point.availability)} · ${latency(point.latency)}`} />
                        ))}
                    </div>
                    <div className="mt-1.5 flex justify-between text-[10px] text-zinc-400" aria-hidden="true">
                        <span>{buckets[0].label}</span><span>{buckets.at(-1).label}</span>
                    </div>
                </div>
                <div className="flex items-center justify-between gap-4 text-sm tabular-nums lg:justify-end">
                    <div className="lg:w-24 lg:text-right">
                        <span className="block text-xs text-zinc-400">Verfügbarkeit</span>
                        <strong>{availability(totals.availability)}</strong>
                    </div>
                    <div className="lg:w-24 lg:text-right">
                        <span className="block text-xs text-zinc-400">Ø Antwortzeit</span>
                        <strong>{latency(totals.latency)}</strong>
                    </div>
                    <FaChevronDown className="text-xs text-zinc-400 transition-transform group-open:rotate-180" aria-hidden="true" />
                </div>
            </summary>
            <div className="mt-4 max-h-80 overflow-auto rounded-xl border border-white/[.06]" tabIndex={0}
                role="region" aria-label={`Messwerte für ${service.displayName || service.monitorId}`}>
                <table className="w-full whitespace-nowrap text-right text-xs tabular-nums">
                    <thead className="sticky top-0 bg-[#1a1b22] text-zinc-300">
                        <tr>
                            <th className="px-3 py-3 text-left">Beginn (UTC)</th>
                            <th className="px-3">Erreichbar / geprüft</th>
                            <th className="px-3">Verfügbarkeit</th>
                            <th className="px-3">Ø Antwortzeit</th>
                            <th className="px-3">In Wartung</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[.05] text-zinc-400">
                        {[...buckets].reverse().map(point => (
                            <tr key={point.label}>
                                <th scope="row" className="px-3 py-2 text-left font-medium">{point.label}</th>
                                <td className="px-3">{point.samples ? `${point.reachable} / ${point.samples}` : '—'}</td>
                                <td className="px-3">{availability(point.availability)}</td>
                                <td className="px-3">{latency(point.latency)}</td>
                                <td className="px-3">{point.maintenanceSamples || '—'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </details>
    );
}

export function HistoryResults({ rows }) {
    if (!rows.some(row => row.totals.samples || row.totals.maintenanceSamples)) {
        return <AdminEmptyState title="Noch keine Messungen" text="Für den gewählten Zeitraum liegen noch keine Daten vor." />;
    }
    return (
        <>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 border-b border-white/[.07] pb-4 text-xs text-zinc-300">
                {[
                    ['bg-emerald-400', 'Erreichbar'], ['bg-amber-400', 'Teilausfall'], ['bg-red-400', 'Ausfall'],
                    ['bg-sky-400', 'Nur Wartung'], ['bg-zinc-700', 'Keine Daten']
                ].map(([color, name]) => (
                    <li key={name} className="flex items-center gap-2"><i className={`h-2 w-2 rounded-sm ${color}`} />{name}</li>
                ))}
            </ul>
            <div className="divide-y divide-white/[.07]">
                {rows.map(row => <HistoryRow key={row.service.regionId + ':' + row.service.monitorId} row={row} />)}
            </div>
            <p className="mt-2 text-xs leading-5 text-zinc-400">
                Die Verfügbarkeit ist der Anteil erreichbarer Prüfungen. Die Antwortzeit zählt nur erhaltene Antworten.
                Wartungen und Messlücken bleiben unberücksichtigt. Öffne einen Dienst für die einzelnen Messwerte.
            </p>
        </>
    );
}

function RangeHistory({ regionId, days, updatedAt }) {
    const [state, setState] = useState(null);
    const [retry, setRetry] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        statusApi.history(days, regionId, controller.signal).then(result => {
            if (!controller.signal.aborted) setState({ rows: historyRows(result, days) });
        }).catch(() => {
            if (!controller.signal.aborted) setState({ failed: true });
        });
        return () => controller.abort();
    }, [regionId, days, updatedAt, retry]);

    if (!state) return <AdminPendingState compact title="Messwerte werden geladen" text="Der Verlauf wird abgerufen." />;
    if (state.failed) return <AdminUnavailableState title="Verlauf nicht verfügbar"
        onRetry={() => { setState(null); setRetry(current => current + 1); }} />;
    return <HistoryResults rows={state.rows} />;
}

export default function StatusHistory({ regionId, updatedAt }) {
    const [days, setDays] = useState(1);
    return (
        <section className="mt-10 rounded-[28px] border border-white/[.07] bg-[#111218] p-5 sm:p-7" aria-label="Messverlauf">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <p className="eyebrow">Verlauf</p>
                    <h2 className="mt-2 font-display text-xl font-bold sm:text-2xl">Verfügbarkeit und Antwortzeit</h2>
                    <p className="mt-2 text-xs text-zinc-400">
                        {days === 1 ? 'Stündlich · einschließlich der laufenden Stunde' : 'Täglich · einschließlich des heutigen Tages'} · UTC
                    </p>
                </div>
                <div role="group" aria-label="Zeitraum" className="flex flex-wrap gap-1">
                    {ranges.map(([range, label]) => (
                        <button key={range} type="button" className={`px-3 py-2 text-xs ${range === days ? 'button-primary' : 'button-secondary'}`}
                            aria-pressed={range === days} onClick={() => setDays(range)}>{label}</button>
                    ))}
                </div>
            </div>
            <RangeHistory key={regionId + ':' + days} regionId={regionId} days={days} updatedAt={updatedAt} />
        </section>
    );
}
