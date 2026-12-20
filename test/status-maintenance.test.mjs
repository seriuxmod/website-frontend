import test from 'node:test';
import assert from 'node:assert/strict';
import { installPeer } from './grpc-peer.mjs';
import { statusApi, statusAdminApi } from '../src/lib/statusAdminApi.js';
import { statusPresentation } from '../src/lib/statusPresentation.js';
import { liveMaintenance, localMinute, maintenanceRequest, toggleScope } from '../src/lib/statusMaintenance.js';
import { historyRows } from '../src/lib/statusHistory.js';
import { StatusService as Status } from '../src/gen/seriuxmod/status/v1/status_service_pb.js';

const scopes = [
    { id: 'all', kind: 'ALL', label: 'Gesamte Plattform' },
    { id: 'website', kind: 'WEBSITE', label: 'Homepage' },
    { id: 'group:API', kind: 'GROUP', label: 'API' },
    { id: 'service:store', kind: 'SERVICE', label: 'Store-Service' }
];
const draft = { id: '00000000-0000-4000-8000-000000000001', revision: 0 };
const now = Date.parse('2026-12-01T10:00:00Z');
const start = now + 3_600_000;
const end = start + 3_600_000;
const form = { title: ' Wartung ', description: 'Öffentliche Ankündigung', scopeIds: ['website'],
    start: localMinute(start), end: localMinute(end), immediate: false };
const stamp = time => ({ seconds: BigInt(time / 1000) });

test('public regional history is anonymous, maintenance writes send the exact scope, UTC dates and revision only with auth', async () => {
    const peer = installPeer();
    try {
        const point = { startsAt: stamp(now), samples: 3, reachable: 2, responseTimeSumMs: 135n, maintenanceSamples: 4 };
        const history = await peer.call(Status, 'getStatusHistory', { days: 1, regionId: 'global' },
            () => statusApi.history(1, 'global'), { generatedAt: stamp(now), bucketSeconds: 3600,
                services: [{ monitorId: 'test', regionId: 'global', points: [point] }] }, { public: true });
        assert.equal(history.services[0].points[0].responseTimeSumMs, 135);
        const create = maintenanceRequest(draft, { ...form, immediate: true }, scopes, now);
        const command = { id: draft.id, expectedRevision: 0, title: form.title.trim(), description: form.description,
            scopeIds: ['website'], endsAt: stamp(end) };
        await peer.call(Status, 'saveMaintenance', command, () => statusAdminApi.saveMaintenance(create));
        const edit = maintenanceRequest({ ...draft, revision: 6 }, { ...form, scopeIds: ['group:API', 'service:store'] }, scopes, now);
        await peer.call(Status, 'saveMaintenance', { ...command, expectedRevision: 6, startsAt: stamp(start), scopeIds: edit.scopeIds },
            () => statusAdminApi.saveMaintenance(edit));
        await peer.call(Status, 'cancelMaintenance', { id: draft.id, expectedRevision: 7 }, () =>
            statusAdminApi.cancelMaintenance({ ...draft, revision: 7, state: 'ACTIVE', title: 'Test' }));
        await assert.rejects(peer.call(Status, 'saveMaintenance', command,
            () => statusAdminApi.saveMaintenance(create), {}, { code: 7 }), { status: 403 });
    } finally { peer.restore(); }
});

test('scopes allow a homepage announcement without a monitor and support group and service unions or platform-wide maintenance', () => {
    let ids = toggleScope([], scopes[1], scopes);
    assert.deepEqual(ids, ['website']);
    for (const index of [2, 3]) ids = toggleScope(ids, scopes[index], scopes);
    assert.deepEqual(ids, ['website', 'group:API', 'service:store']);
    ids = toggleScope(ids, scopes[0], scopes);
    assert.deepEqual(ids, ['all']);
    assert.deepEqual(toggleScope(ids, scopes[3], scopes), ['service:store']);
    assert.deepEqual(toggleScope(ids, scopes[0], scopes), []);
});

test('maintenance validation protects scope, title, time range and the precise start of an ongoing window', () => {
    const active = { ...draft, revision: 1, startsAt: '2026-12-01T09:30:12.333Z', state: 'ACTIVE' };
    assert.equal(maintenanceRequest(active, form, scopes, now).startsAt, active.startsAt);
    assert.equal(maintenanceRequest(draft, { ...form, immediate: true, start: '' }, scopes, now).startsAt, undefined);
    for (const invalid of [{ title: '   ' }, { title: 'x'.repeat(121) }, { description: 'x'.repeat(1501) },
        { start: '' }, { start: localMinute(now - 60_000) }, { start: form.end }, { end: '' },
        { end: localMinute(now + 91 * 86_400_000) }, { scopeIds: [] }, { scopeIds: ['unknown'] },
        { scopeIds: ['all', 'website'] }]) {
        assert.throws(() => maintenanceRequest(draft, { ...form, ...invalid }, scopes, now));
    }
    const items = ['ENDED', 'SCHEDULED', 'CANCELLED', 'ACTIVE'].map(state => ({ state, startsAt:
        new Date(state === 'ACTIVE' ? now : end).toISOString() }));
    assert.deepEqual(liveMaintenance(items).map(item => item.state), ['ACTIVE', 'SCHEDULED']);
    assert.equal(statusPresentation('MAINTENANCE').label, 'Wartung');
});

const historyPoint = (ago, samples, reachable, responseTimeSumMs, maintenanceSamples = 0) => ({
    startsAt: new Date(now - ago * 3_600_000).toISOString(), samples, reachable, responseTimeSumMs, maintenanceSamples
});

test('history uses UTC buckets with gaps and sample-weighted means, excluding maintenance and missing responses', () => {
    const services = [{ points: [historyPoint(23, 0, 0, 0, 8), historyPoint(3, 3, 2, 80),
        historyPoint(2, 1, 0, 0), historyPoint(0, 6, 6, 60, 2), historyPoint(24, 4, 4, 20)] }];
    const [row] = historyRows({ services, generatedAt: new Date(now + 47_000), bucketSeconds: 3600 }, 1);
    assert.equal(row.buckets.length, 24);
    assert.equal(row.buckets[0].availability, null);
    assert.equal(row.buckets[0].maintenanceSamples, 8);
    assert.equal(row.buckets.at(-3).availability, 0);
    assert.equal(row.buckets.at(-3).latency, null);
    assert.equal(row.buckets.at(-2).availability, null);
    assert.equal(row.buckets.at(-1).latency, 10);
    assert.deepEqual(row.totals, { availability: 0.8, latency: 17.5, samples: 10, reachable: 8, maintenanceSamples: 10 });
    for (const days of [7, 30]) {
        const [daily] = historyRows({ services: [{ points: [historyPoint(10, 4, 4, 0)] }], generatedAt: new Date(now), bucketSeconds: 86400 }, days);
        assert.equal(daily.buckets.length, days);
        assert.equal(daily.buckets.at(-1).latency, 0);
        assert.equal(daily.buckets.at(-1).availability, 1);
    }
});
