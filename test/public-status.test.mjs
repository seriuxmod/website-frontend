import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { availability, bucketKind, latency, responseTime, monitorStatus, serviceState } from '../src/pages/status/statusModel.js';

let server, ServiceRows, ServiceCards, StatusFlow;
before(async () => {
    server = await createServer({
        root: fileURLToPath(new URL('../', import.meta.url)),
        logLevel: 'silent', server: { middlewareMode: true, watch: null, ws: false }
    });
    ({ ServiceRows } = await server.ssrLoadModule('/src/pages/status/ServiceList.jsx'));
    ({ default: ServiceCards } = await server.ssrLoadModule('/src/pages/status/ServiceCards.jsx'));
    ({ default: StatusFlow } = await server.ssrLoadModule('/src/pages/status/StatusFlow.jsx'));
});
after(async () => { await server?.close(); });

const user = { monitorId: 'user-resource-service', regionId: 'region-a', state: 'UP', responseTimeMs: 0, displayName: 'User Service' };
const store = { monitorId: 'store-resource-service', regionId: 'region-a', state: 'DOWN', responseTimeMs: 0, displayName: 'Store Service' };
const render = (component, props) => renderToStaticMarkup(React.createElement(component, props));

test('planned routes keep seven separate service states and unmonitored infrastructure neutral', () => {
    const services = [user, store, { ...user, monitorId: 'test-redis' }];
    const flow = render(StatusFlow, { services });
    assert.match(flow, /Geplanter Datenfluss.*Internet-Anfragen.*Loadbalancer.*EU-API-Gateway.*US-API-Gateway.*MongoDB.*Redis/s);
    const names = ['Authentication', 'User', 'Forum', 'Social', 'Store', 'Status', 'Realtime'];
    assert.equal(flow.match(/sx-flow-service"/g)?.length, names.length);
    for (const name of names) assert.ok(flow.includes('>' + name + '-Service<'));
    assert.match(flow, /User-Service.*Online.*Store-Service.*Offline.*Redis.*Online/s);
    assert.equal(flow.match(/data-tone=/g)?.length, 3);
    assert.doesNotMatch(flow, /Docker|Replikat|Swarm|Launcher/);
    assert.doesNotMatch(render(StatusFlow, { services: [] }), /data-tone=|Online|Offline/);
});

test('one service can have a partial outage across regions without affecting other services', () => {
    const other = { ...user, regionId: 'region-b', state: 'DOWN' };
    assert.equal(monitorStatus([user], 'test-redis'), null);
    assert.equal(monitorStatus([user, store], user.monitorId).label, 'Online');
    assert.equal(monitorStatus([user, store], store.monitorId).label, 'Offline');
    assert.equal(monitorStatus([user, other, store], user.monitorId).label, 'Eingeschränkt');
    assert.equal(monitorStatus([user, { ...other, state: 'MAINTENANCE' }], user.monitorId).label, 'Wartung');
});

test('cards show only real monitors with regional names, state and measured response time', () => {
    const other = { ...user, regionId: 'region-b', state: 'MAINTENANCE', desiredReplicas: 124 };
    assert.equal(render(ServiceCards, { services: [] }), '');
    const cards = render(ServiceCards, { services: [user, store, other] });
    assert.equal(cards.match(/class="sx-service-card"/g)?.length, 3);
    assert.match(cards, /User Service.*region-a.*Online.*0 ms.*Store Service.*Offline.*—.*region-b.*Wartung.*—/s);
    assert.equal(cards.match(/0 ms/g)?.length, 1);
    assert.doesNotMatch(cards, /124|Replikat|Docker/);
    assert.doesNotMatch(render(ServiceCards, { services: [user] }), /region-a/);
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
