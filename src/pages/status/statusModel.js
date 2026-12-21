import { statusPresentation } from '../../lib/statusPresentation.js';

export const monitorKey = service => service.regionId + ':' + service.monitorId;
export const responseTime = service =>
    ['UP', 'DEGRADED'].includes(service.state) && Number.isFinite(service.responseTimeMs) && service.responseTimeMs >= 0
        ? service.responseTimeMs : null;

const offline = { label: 'Offline', tone: 'red' };
const slow = { label: 'Verzögert', tone: 'orange' };

export function serviceState(service) {
    if (['DOWN', 'MISSING', 'OUT_OF_SERVICE'].includes(service.state)) return offline;
    if (service.state === 'UP' && responseTime(service) >= 500) return slow;
    return statusPresentation(service.state);
}

// Diagram roles only. Every monitor, including unrecognised ones, belongs in the list.
const roles = new Map([
    ['oauth2-server', 'auth'],
    ['user-resource-service', 'platform'],
    ['forum-resource-service', 'platform'],
    ['social-resource-service', 'platform'],
    ['store-resource-service', 'platform'],
    ['status-service', 'platform'],
    ['realtime-service', 'realtime'],
    ['test-redis', 'redis']
]);

export function roleStatus(services, role) {
    const targets = services.filter(service => roles.get(service.monitorId) === role);
    if (!targets.length) return null;
    const states = targets.map(serviceState);
    if (states.every(state => state.label === states[0].label)) return states[0];
    if (states.every(state => state.tone === 'red')) return offline;
    if (states.some(state => ['red', 'orange'].includes(state.tone))) return statusPresentation('DEGRADED');
    if (targets.some(service => service.state === 'MAINTENANCE')) return statusPresentation('MAINTENANCE');
    return statusPresentation('UNKNOWN');
}

export function bucketKind(point) {
    if (!point.samples) return point.maintenanceSamples ? 'maintenance' : 'empty';
    if (!point.reachable) return 'outage';
    return point.reachable === point.samples ? 'available' : 'partial';
}

const percent = new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 2 });
const millis = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
export const latency = ms => Number.isFinite(ms) ? millis.format(ms) + ' ms' : '—';
export function availability(value) {
    if (!Number.isFinite(value)) return '—';
    if (value < 1 && value > 0.9999) return '> 99,99 %';
    return percent.format(value);
}
