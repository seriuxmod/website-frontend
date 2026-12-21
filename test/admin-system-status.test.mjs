import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let server, ServiceGroups, DockerStatus;
before(async () => {
    server = await createServer({
        root: fileURLToPath(new URL('../', import.meta.url)),
        logLevel: 'silent', server: { middlewareMode: true, watch: null, ws: false }
    });
    ({ ServiceGroups } = await server.ssrLoadModule('/src/components/admin/AdminServiceHealth.jsx'));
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
