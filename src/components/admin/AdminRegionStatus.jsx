import { Link } from 'react-router-dom';
import { AdminEmptyState, AdminPendingState, AdminUnavailableState } from './AdminUi.jsx';
import { statusPresentation } from '../../lib/statusPresentation.js';

export default function AdminRegionStatus({ summary, state, onRetry, stacks, dockerState = 'hidden' }) {
    return <section className="rounded-[28px] border border-white/[.07] bg-[#111218] p-5 sm:p-7">
        <p className="eyebrow">STATUS-SERVICE</p>
        <h3 className="mt-2 font-display text-2xl font-bold">Gemeldete Regionen</h3>
        <p className="mt-2 text-xs leading-6 text-zinc-500">Konfigurierte Regionen aus dem Backend. Keine abgeleitete Geografie oder geschätzten Anfragezahlen.</p>
        <div className="mt-6">
            {state === 'error' ? <AdminUnavailableState onRetry={onRetry} />
                : state !== 'ready' ? <AdminPendingState title="Regionsstatus wird geladen" />
                    : !summary?.regions?.length ? <AdminEmptyState title="Keine Regionen gemeldet" text="Der Status-Snapshot enthält keine regionalen Zuordnungen." />
                        : <ul className="grid gap-3 sm:grid-cols-2">{summary.regions.map(entry => {
                            const view = statusPresentation(entry.overallStatus);
                            return <li key={entry.region.regionId} className="rounded-2xl border border-white/[.06] bg-black/15 p-4">
                                <div className="flex flex-wrap items-center justify-between gap-3"><b className="text-sm">{entry.region.displayName || entry.region.regionId}</b><span className={`text-xs ${view.text}`}>{view.label}</span></div>
                                <p className="mt-2 break-all font-mono text-[10px] text-zinc-500">{entry.region.regionId}</p>
                                <p className="mt-3 text-xs text-zinc-400">{entry.healthyServices}/{entry.monitoredServices} Dienste erreichbar · {entry.incidentCount} Vorfälle</p>
                            </li>;
                        })}</ul>}
        </div>
        {dockerState !== 'hidden' && (
            <section className="mt-6 border-t border-white/[.07] pt-5" aria-label="Docker-Instanzen">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-display text-lg font-bold">Docker-Instanzen</h4>
                    <Link className="text-xs font-bold text-orange-300" to="/admin/system-status">Details je Dienst →</Link>
                </div>
                {dockerState === 'error' ? (
                    <AdminUnavailableState title="Docker-Daten nicht verfügbar" onRetry={onRetry} />
                ) : dockerState !== 'ready' ? (
                    <AdminPendingState compact title="Docker-Instanzen werden abgefragt" />
                ) : !stacks?.length ? (
                    <AdminEmptyState title="Keine Instanzzahlen verfügbar" text="Der Status-Service meldet derzeit keine Docker-Replikate." />
                ) : (
                    <ul className="space-y-2">
                        {stacks.map(({ stackName, running, desired }) => (
                            <li key={stackName} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[.06] bg-black/15 px-4 py-3">
                                <b className="min-w-0 break-all text-sm text-zinc-200">{stackName}</b>
                                <span className="text-xs tabular-nums text-zinc-400">
                                    <strong className={running < desired ? 'text-amber-300' : 'text-white'}>{running} laufend</strong>
                                    {' · '}{desired} vorgesehen
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        )}
        <Link className="mt-6 inline-block text-xs font-bold text-orange-300" to="/status">Öffentlichen Systemstatus öffnen →</Link>
    </section>;
}
