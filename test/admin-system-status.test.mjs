import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { monitorStatus } from '../src/pages/status/statusModel.js';

let server, ServiceGroups, DockerStatus, StatusFlow;
before(async () => {
    server = await createServer({
        root: fileURLToPath(new URL('../', import.meta.url)),
        logLevel: 'silent', server: { middlewareMode: true, watch: null, ws: false }
    });
    ({ ServiceGroups } = await server.ssrLoadModule('/src/components/admin/AdminServiceHealth.jsx'));
    ({ default: StatusFlow } = await server.ssrLoadModule('/src/components/admin/StatusFlow.jsx'));
    ({ DockerStatus } = await server.ssrLoadModule('/src/components/admin/AdminSystemStatusView.jsx'));
});
after(async () => { await server?.close(); });

const groups = [
    { name: 'Core Services', order: 10, monitoredServices: 7, healthyServices: 7, averageResponseTimeMs: 12 },
    { name: 'Test Infrastructure', order: 20, monitoredServices: 1, healthyServices: 1, averageResponseTimeMs: 0 }
];
const services = ['Auth', 'User', 'Forum', 'Social', 'Store', 'Status', 'Realtime', 'Redis'].map((displayName, i) => ({
    displayName, monitorId: displayName.toLowerCase(), regionId: 'global', state: 'UP',
    group: groups[i === 7 ? 1 : 0].name, groupOrder: i === 7 ? 20 : 10, responseTimeMs: i === 7 ? 0 : 12
}));
const render = (component, props) => renderToStaticMarkup(React.createElement(component, props));
const health = (result, entries = groups) => render(ServiceGroups, { groups: entries, result, onRetry() {} });

test('all eight probes and both Alpha groups appear independently of Docker discovery', () => {
    const html = health({ services });
    assert.match(html, /Core Services.*7\/7 Prüfungen erfolgreich.*Ø 12 ms/);
    assert.match(html, /Test Infrastructure.*1\/1 Prüfungen erfolgreich.*Redis.*0 ms/);
    for (const { displayName } of services) assert.ok(html.includes('>' + displayName + '<'));
    assert.equal(html.match(/<li /g).length, 8);
    assert.doesNotMatch(html, /Docker|Replikat|Instanzen|Skalieren/);
    const docker = render(DockerStatus, { data: { platform: {}, topology: { nodes: [] },
        swarmServices: [{ swarmMode: 'external', desiredReplicas: 1, runningReplicas: 1 }] } });
    assert.match(docker, /Docker-Metriken fehlen/);
    assert.doesNotMatch(docker, /1\/1|0\/0|skalieren|CPU-Kapazität|keine Topologie/i);
});

test('new groups and regional probes survive snapshot changes without fabricated latencies', () => {
    const result = { services: ['MAINTENANCE', 'DOWN', 'PAUSED', 'DEGRADED'].map((state, index) => ({
        ...services[0], group: 'Neue Gruppe', regionId: 'zone-' + index, state, responseTimeMs: index === 3 ? 87 : 0
    })) };
    const html = health(result, []);
    assert.match(html, /Neue Gruppe.*zone-0.*Wartung.*zone-1.*Offline.*zone-2.*Pausiert.*zone-3.*Eingeschränkt.*87 ms/);
    assert.doesNotMatch(html, /0 ms|undefined|NaN/);
});

test('group totals stay visible while details are pending, empty or unavailable', () => {
    assert.match(health(null), /Core Services.*Test Infrastructure.*Messwerte werden geladen/);
    assert.match(health({ services: [] }), /Core Services.*Keine Einzelmessungen/);
    const failed = health({ failed: true });
    assert.match(failed, /Core Services.*7\/7.*Einzelmessungen nicht verfügbar.*Erneut versuchen/);
    assert.doesNotMatch(failed, /Messwerte werden geladen|0\/0|>Auth</);
});

const user = { monitorId: 'user-resource-service', regionId: 'region-a', state: 'UP' };
const store = { monitorId: 'store-resource-service', regionId: 'region-a', state: 'DOWN' };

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
