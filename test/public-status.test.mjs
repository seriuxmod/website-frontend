import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { availability, bucketKind, latency, responseTime, roleStatus, serviceState } from '../src/pages/status/statusModel.js';

let server, ServiceRows, StatusFlow;
before(async () => {
    server = await createServer({
        root: fileURLToPath(new URL('../', import.meta.url)),
        logLevel: 'silent', server: { middlewareMode: true, watch: null, ws: false }
    });
    ({ ServiceRows } = await server.ssrLoadModule('/src/pages/status/ServiceList.jsx'));
    ({ default: StatusFlow } = await server.ssrLoadModule('/src/pages/status/StatusFlow.jsx'));
});
after(async () => { await server?.close(); });

const user = { monitorId: 'user-resource-service', regionId: 'region-a', state: 'UP', responseTimeMs: 0, displayName: 'User Service' };
const store = { monitorId: 'store-resource-service', regionId: 'region-a', state: 'DOWN', responseTimeMs: 0, displayName: 'Store Service' };
const render = (component, props) => renderToStaticMarkup(React.createElement(component, props));

test('routing marks only monitored destinations and retains partial outages', () => {
    assert.equal(roleStatus([user], 'router'), null);
    assert.equal(roleStatus([user], 'redis'), null);
    assert.equal(roleStatus([user], 'platform').label, 'Online');
    assert.equal(roleStatus([user, store], 'platform').label, 'Eingeschränkt');
    assert.equal(roleStatus([store], 'platform').label, 'Offline');
    assert.equal(roleStatus([user, { ...store, state: 'MAINTENANCE' }], 'platform').label, 'Wartung');
    const flow = render(StatusFlow, { services: [user, store] });
    assert.match(flow, /Website.*Launcher &amp; Client.*SeriuxMod.*API-Gateway.*Kerndienste.*Eingeschränkt/s);
    assert.doesNotMatch(flow, /Docker|Replikat|Online|Swarm/);
});

test('missing or paused monitors never become a 0 ms response', () => {
    assert.equal(latency(responseTime(user)), '0 ms');
    for (const state of ['MISSING', 'DOWN', 'CRITICAL', 'PAUSED', 'MAINTENANCE', 'UNKNOWN']) {
        assert.equal(responseTime({ ...user, state }), null);
    }
    assert.equal(serviceState({ ...user, responseTimeMs: 510 }).label, 'Verzögert');
    assert.equal(serviceState({ ...user, state: 'PAUSED' }).label, 'Pausiert');
    assert.equal(serviceState({ ...user, state: 'MAINTENANCE' }).label, 'Wartung');
    assert.equal(latency(responseTime({ ...user, responseTimeMs: null })), '—');
    assert.equal(availability(0.999999), '> 99,99 %');
    assert.equal(availability(null), '—');
});

test('history distinguishes outages, partial reachability, maintenance and unobserved periods', () => {
    assert.equal(bucketKind({ samples: 0 }), 'empty');
    assert.equal(bucketKind({ samples: 0, maintenanceSamples: 4 }), 'maintenance');
    assert.equal(bucketKind({ samples: 5, reachable: 0 }), 'outage');
    assert.equal(bucketKind({ samples: 5, reachable: 4 }), 'partial');
    assert.equal(bucketKind({ samples: 5, reachable: 5 }), 'available');
});

test('live rows survive absent history, join by monitor and region, and omit private fields', () => {
    const other = { ...user, regionId: 'region-b', displayName: 'Anderer Standort' };
    const custom = { ...store, monitorId: 'unknown', displayName: 'Weiterer Dienst', desiredReplicas: 124, runningReplicas: 123 };
    const services = [user, other, custom];
    const pending = render(ServiceRows, { services, history: null });
    assert.match(pending, /User Service.*Online.*0 ms.*Lädt/s);
    const failed = render(ServiceRows, { services, history: { failed: true } });
    assert.match(failed, /Weiterer Dienst.*Offline.*Keine Messwerte/s);
    assert.doesNotMatch(failed, /123|124|Replikat|Docker/);
    const totals = { samples: 4, reachable: 3, latency: 21, availability: 0.75 };
    const rows = [{ service: other, totals, buckets: [{ label: '04.12.', ...totals }] }];
    const html = render(ServiceRows, { services, history: { rows } });
    assert.equal(html.match(/<details/g)?.length, 1);
    assert.match(html, /region-a.*Keine Messwerte.*region-b.*21 ms.*75.*Teilausfall.*04.12./s);
});
