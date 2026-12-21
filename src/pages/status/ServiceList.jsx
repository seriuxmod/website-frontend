import { useEffect, useState } from 'react';
import { LuActivity, LuChevronDown, LuDatabase, LuKeyRound, LuMessagesSquare, LuRadio, LuServer,
    LuShoppingBag, LuUser, LuUsers } from 'react-icons/lu';
import { statusApi } from '../../lib/statusAdminApi.js';
import { historyRows } from '../../lib/statusHistory.js';
import { availability, bucketKind, latency, monitorKey, responseTime, serviceState } from './statusModel.js';

const periods = [[1, '24 Std.'], [7, '7 Tage'], [30, '30 Tage']];
const segments = { available: 'Erreichbar', partial: 'Teilausfall', outage: 'Ausfall', maintenance: 'Nur Wartung', empty: 'Keine Daten' };
const icons = {
    'oauth2-server': LuKeyRound, 'user-resource-service': LuUser, 'social-resource-service': LuUsers,
    'forum-resource-service': LuMessagesSquare, 'store-resource-service': LuShoppingBag, 'status-service': LuActivity,
    'realtime-service': LuRadio, 'test-redis': LuDatabase
};

function BucketTable({ buckets, title }) {
    return (
        <div className="sx-status-detail" role="region" tabIndex={0} aria-label={'Messwerte für ' + title}>
            <table>
                <thead><tr>
                    <th>Beginn (UTC)</th><th>Erreichbar / geprüft</th><th>Verfügbarkeit</th>
                    <th>Ø Antwortzeit</th><th>In Wartung</th>
                </tr></thead>
                <tbody>{[...buckets].reverse().map(point => (
                    <tr key={point.label}>
                        <th scope="row">{point.label}</th>
                        <td>{point.samples ? point.reachable + ' / ' + point.samples : '—'}</td>
                        <td>{availability(point.availability)}</td>
                        <td>{latency(point.latency)}</td>
                        <td>{point.maintenanceSamples || '—'}</td>
                    </tr>
                ))}</tbody>
            </table>
        </div>
    );
}

function ServiceRow({ service, row, pending, showRegion }) {
    const state = serviceState(service);
    const Icon = icons[service.monitorId] ?? LuServer;
    const name = service.displayName || service.monitorId;
    const available = Boolean(row && (row.totals.samples || row.totals.maintenanceSamples));
    const cells = (
        <>
            <span className="sx-status-name">
                <span className="sx-status-icon"><Icon aria-hidden /></span>
                <b>{name}{showRegion && <small>{service.regionId}</small>}</b>
            </span>
            <span className="sx-status-tag" data-tone={state.tone}><i aria-hidden />{state.label}</span>
            <span className="sx-status-number"><span>Aktuell</span>{latency(responseTime(service))}</span>
            <span className="sx-status-number"><span>Ø Antwortzeit</span>{latency(row?.totals.latency)}</span>
            <span className="sx-status-number"><span>Verfügbarkeit</span>{availability(row?.totals.availability)}</span>
            <span className="sx-status-bars">
                {available ? row.buckets.map(point => (
                    <i key={point.label} data-kind={bucketKind(point)}
                        title={`${point.label} UTC · ${segments[bucketKind(point)]} · ${availability(point.availability)} · ${latency(point.latency)}`} />
                )) : <small>{pending ? 'Lädt …' : 'Keine Messwerte'}</small>}
            </span>
            {available && <LuChevronDown aria-hidden className="sx-status-open" />}
        </>
    );
    return available ? (
        <details>
            <summary className="sx-status-grid">{cells}</summary>
            <BucketTable buckets={row.buckets} title={name} />
        </details>
    ) : <div className="sx-status-grid">{cells}</div>;
}

export function ServiceRows({ services, history }) {
    const rows = new Map((history?.rows ?? []).map(row => [monitorKey(row.service), row]));
    const regions = new Set(services.map(service => service.regionId));
    return (
        <div className="sx-status-rows">
            <div className="sx-status-grid sx-status-columns" aria-hidden="true">
                <span>Dienst</span><span>Status</span><span>Aktuell</span><span>Ø Antwortzeit</span>
                <span>Verfügbarkeit</span><span>Verlauf</span>
            </div>
            {services.map(service => (
                <ServiceRow key={monitorKey(service)} service={service} showRegion={regions.size > 1}
                    row={rows.get(monitorKey(service))} pending={!history} />
            ))}
        </div>
    );
}

function ServiceHistory({ services, regionId, days, updatedAt }) {
    const [history, setHistory] = useState(null);
    const [retry, setRetry] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        statusApi.history(days, regionId, controller.signal).then(result => {
            if (!controller.signal.aborted) setHistory({ rows: historyRows(result, days) });
        }).catch(() => {
            if (!controller.signal.aborted) setHistory({ failed: true });
        });
        return () => controller.abort();
    }, [days, regionId, updatedAt, retry]);

    return (
        <>
            {history?.failed && (
                <div className="sx-status-warning" role="alert">
                    Der Messverlauf ist gerade nicht verfügbar.
                    <button className="sx-btn sx-btn--secondary sx-btn--sm" type="button"
                        onClick={() => { setHistory(null); setRetry(current => current + 1); }}>Erneut versuchen</button>
                </div>
            )}
            <ServiceRows services={services} history={history} />
            <div className="sx-status-legend">
                {Object.entries(segments).map(([id, label]) => <span key={id}><i data-kind={id} />{label}</span>)}
            </div>
            <p className="sx-status-hint">
                {days === 1 ? 'Ein Balken pro Stunde.' : 'Ein Balken pro Tag.'} Öffne einen Dienst für die einzelnen Messwerte.
                Wartungen und Messlücken zählen nicht zur Verfügbarkeit.
            </p>
        </>
    );
}

export default function ServiceList({ services, regionId, updatedAt }) {
    const [days, setDays] = useState(1);
    const healthy = services.filter(service => service.state === 'UP').length;
    return (
        <section className="sx-status-services" aria-label="Dienste und Messverlauf">
            <div className="sx-status-list-head">
                <h2>Dienste <small>{services.length > 0 && `${healthy} von ${services.length} online`}</small></h2>
                <div className="sx-switch" role="group" aria-label="Zeitraum">
                    {periods.map(([range, label]) => (
                        <button key={range} type="button" className="sx-btn sx-btn--ghost sx-btn--sm"
                            aria-pressed={days === range} onClick={() => setDays(range)}>{label}</button>
                    ))}
                </div>
            </div>
            {services.length ? (
                <ServiceHistory key={regionId + ':' + days} services={services}
                    days={days} regionId={regionId} updatedAt={updatedAt} />
            ) : <p className="sx-status-muted">Für diese Region sind keine Dienste gemeldet.</p>}
        </section>
    );
}
