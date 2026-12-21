import { useCallback, useEffect, useRef, useState } from 'react';
import { LuAlertCircle, LuAlertTriangle, LuCheckCircle2, LuChevronDown, LuGlobe2, LuHelpCircle,
    LuPauseCircle, LuRefreshCw, LuWrench } from 'react-icons/lu';
import { statusApi } from '../../lib/statusAdminApi.js';
import { liveMaintenance } from '../../lib/statusMaintenance.js';
import { statusPresentation } from '../../lib/statusPresentation.js';
import usePageTitle from '../../hooks/usePageTitle.js';
import MaintenanceNotice from '../../components/status/MaintenanceNotice.jsx';
import StatusFlow from './StatusFlow.jsx';
import ServiceCards from './ServiceCards.jsx';
import ServiceList from './ServiceList.jsx';
import './status.css';

const overall = {
    UP: [LuCheckCircle2, 'Alle Systeme sind betriebsbereit'],
    DEGRADED: [LuAlertTriangle, 'Einige Systeme sind eingeschränkt'],
    CRITICAL: [LuAlertCircle, 'Störung erkannt'],
    MAINTENANCE: [LuWrench, 'Wartungsarbeiten laufen'],
    PAUSED: [LuPauseCircle, 'Dienste pausiert'],
    UNKNOWN: [LuHelpCircle, 'Status unbekannt']
};
const clock = new Intl.DateTimeFormat('de-DE', { timeStyle: 'medium' });

export default function SystemStatus() {
    usePageTitle('Systemstatus · SeriuxMod');
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [regionId, setRegionId] = useState('');
    const request = useRef(null);

    const load = useCallback(async () => {
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setLoading(true);
        try {
            const next = await statusApi.summary(controller.signal);
            if (controller.signal.aborted) return;
            setData(next);
            setRegionId(id => next.regions.some(entry => entry.region.regionId === id) ? id : '');
            setFailed(false);
        } catch {
            if (!controller.signal.aborted) setFailed(true);
        } finally {
            if (!controller.signal.aborted) setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
        const interval = window.setInterval(load, 30_000);
        return () => {
            window.clearInterval(interval);
            request.current?.abort();
        };
    }, [load]);

    const displayed = regionId ? data?.regions.find(entry => entry.region.regionId === regionId) : data;
    const services = displayed?.services ?? [];
    const maintenance = liveMaintenance(displayed?.maintenance ?? []);
    const [Icon, label] = overall[displayed?.overallStatus] ?? overall.UNKNOWN;
    const time = Date.parse(displayed?.generatedAt);

    return (
        <main className="sx-status">
            <div className="sx-status-wrap">
                <header className="sx-status-intro">
                    <div>
                        <h1>Systemstatus</h1>
                        <div className="sx-status-overall" aria-live="polite">
                            <strong data-tone={failed ? 'orange' : statusPresentation(displayed?.overallStatus).tone}>
                                {failed ? <LuAlertTriangle aria-hidden /> : <Icon aria-hidden />}
                                {failed ? 'Aktualisierung fehlgeschlagen' : displayed ? label : 'Status wird geladen …'}
                            </strong>
                            {Number.isFinite(time) && (
                                <time dateTime={displayed.generatedAt}>
                                    {failed ? 'Letzter Stand' : 'Aktualisiert um'} {clock.format(time)} Uhr
                                </time>
                            )}
                        </div>
                    </div>
                    <div className="sx-status-tools">
                        <label className="sx-status-region">
                            <LuGlobe2 aria-hidden />
                            <select aria-label="Region" value={regionId} onChange={event => setRegionId(event.target.value)}>
                                <option value="">Alle Regionen</option>
                                {data?.regions.map(({ region }) => (
                                    <option key={region.regionId} value={region.regionId}>{region.displayName || region.regionId}</option>
                                ))}
                            </select>
                            <LuChevronDown aria-hidden />
                        </label>
                        <button className="sx-btn sx-btn--secondary" type="button" aria-label="Aktualisieren"
                            title="Aktualisieren" disabled={loading} onClick={load}>
                            <LuRefreshCw className={loading ? 'animate-spin' : ''} aria-hidden /><span>Aktualisieren</span>
                        </button>
                    </div>
                </header>
                {failed && <p className="sx-status-warning" role="alert">
                    {displayed ? 'Die aktuellen Daten fehlen. Du siehst den letzten bekannten Stand.' :
                        'Der Systemstatus ist gerade nicht verfügbar. Bitte versuche es erneut.'}
                </p>}
                {!displayed && loading && <div className="sx-status-loading" role="status">Messwerte werden abgerufen …</div>}
                {displayed && (
                    <>
                        <StatusFlow services={services} />
                        {(maintenance.length > 0 || displayed.maintenanceUnavailable) && (
                            <section aria-label="Wartungsarbeiten" className="mt-6 grid gap-3">
                                {displayed.maintenanceUnavailable && (
                                    <div className="sx-status-warning" role="alert">
                                        {maintenance.length ? 'Der Wartungsplan zeigt den letzten bekannten Stand.' : 'Wartungsplan nicht verfügbar.'}
                                        <button className="sx-btn sx-btn--secondary sx-btn--sm" type="button"
                                            disabled={loading} onClick={load}>Erneut versuchen</button>
                                    </div>
                                )}
                                {maintenance.map(item => <MaintenanceNotice key={item.id} item={item} />)}
                            </section>
                        )}
                        <ServiceCards services={services} />
                        <ServiceList services={services} regionId={regionId} updatedAt={displayed.generatedAt} />
                        <section className="sx-status-incidents" aria-label="Gemeldete Vorfälle">
                            <h2>Gemeldete Vorfälle</h2>
                            {displayed.incidents.map((incident, index) => (
                                <article key={incident.regionId + ':' + incident.monitorId + ':' + index}>
                                    <strong>{incident.serviceName || incident.monitorId}</strong>
                                    <small>{incident.regionId} · {incident.severity}</small>
                                    <p>{incident.message}</p>
                                </article>
                            ))}
                            {!displayed.incidents.length && (
                                <p className="sx-status-muted"><LuCheckCircle2 aria-hidden />Keine Vorfälle gemeldet</p>
                            )}
                        </section>
                    </>
                )}
            </div>
        </main>
    );
}
