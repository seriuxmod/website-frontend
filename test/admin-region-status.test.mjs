import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { createServer } from 'vite';
import { historyRows } from '../src/lib/statusHistory.js';

let server, AdminRegionStatus;
before(async () => {
    server = await createServer({
        root: fileURLToPath(new URL('../', import.meta.url)),
        logLevel: 'silent',
        server: { middlewareMode: true, watch: null, ws: false }
    });
    ({ default: AdminRegionStatus } = await server.ssrLoadModule('/src/components/admin/AdminRegionStatus.jsx'));
});
after(async () => { await server?.close(); });

const example = [{ stackName: 'Testdatensatz', running: 6, desired: 9 }];
function render(dockerState, stacks) {
    return renderToStaticMarkup(React.createElement(MemoryRouter, null,
        React.createElement(AdminRegionStatus, { state: 'ready', dockerState, stacks, onRetry() {} })));
}

test('dashboard renders stack numbers only for an available private response', () => {
    for (const state of [undefined, 'hidden']) {
        assert.doesNotMatch(render(state, example), /Docker|Testdatensatz|system-status/);
    }
    const html = render('ready', example);
    assert.match(html, /Testdatensatz/);
    assert.match(html, /6 laufend/);
    assert.match(html, /9 vorgesehen/);
    assert.match(html, /href="\/admin\/system-status"/);
});

test('missing Docker information and failed requests never display zeroes or stale counts', () => {
    const empty = render('ready', []);
    assert.match(empty, /Keine Instanzzahlen verfügbar/);
    assert.doesNotMatch(empty, /0 laufend|0 vorgesehen/);
    const loading = render('loading', example);
    assert.match(loading, /Docker-Instanzen werden abgefragt/);
    const error = render('error', example);
    assert.match(error, /Docker-Daten nicht verfügbar/);
    assert.doesNotMatch(loading + error, /Testdatensatz|6 laufend|9 vorgesehen/);
});

test('direct access to system status requires the status permission before mounting the data view', async () => {
    const { default: SystemStatus } = await server.ssrLoadModule('/src/components/admin/AdminSystemStatusView.jsx');
    const h = React.createElement;
    const renderRoute = context => renderToStaticMarkup(
        h(MemoryRouter, { initialEntries: ['/admin/system-status'] },
            h(Routes, null,
                h(Route, { path: '/admin', element: h(Outlet, { context }) },
                    h(Route, { path: 'system-status', element: h(SystemStatus) }))))
    );
    for (const context of [undefined, { canViewSystemStatus: false }]) {
        const denied = renderRoute(context);
        assert.match(denied, /Kein Zugriff/);
        assert.doesNotMatch(denied, /Live-Status wird geladen/);
    }
    assert.match(renderRoute({ canViewSystemStatus: true }), /Live-Status wird geladen/);
});

test('maintenance notices announce scope publicly, with edit and end actions only in the planner', async () => {
    const { default: Notice } = await server.ssrLoadModule('/src/components/status/MaintenanceNotice.jsx');
    const { default: Planner } = await server.ssrLoadModule('/src/components/admin/MaintenancePlanner.jsx');
    const scopes = [{ id: 'website', label: 'Homepage', kind: 'WEBSITE' }, { id: 'group:API', label: 'API', kind: 'GROUP' }];
    const item = { id: 'test', title: 'Testdatensatz', description: '<script>Test</script>', state: 'ACTIVE',
        startsAt: '2026-12-01T10:00:00Z', endsAt: '2026-12-01T11:00:00Z', scopes };
    const h = React.createElement;
    const notice = renderToStaticMarkup(h(Notice, { item }));
    assert.match(notice, /Laufende Wartung/);
    assert.match(notice, /Homepage/);
    assert.match(notice, /Gruppe · API/);
    assert.match(notice, /&lt;script&gt;/);
    assert.doesNotMatch(notice, /<script>|button|Bearbeiten|beenden|Absagen/);
    const planner = summary => renderToStaticMarkup(h(MemoryRouter, null, h(Planner, { summary })));
    const summary = { maintenance: [item, { ...item, id: 'later', state: 'SCHEDULED' }], maintenanceScopes: scopes };
    assert.match(planner(summary), /Wartung ankündigen.*Bearbeiten.*Jetzt beenden.*Geplante Wartung.*Absagen/);
    assert.match(planner({ ...summary, maintenance: [] }), /Keine Wartungen angekündigt/);
    const unavailable = planner({ ...summary, maintenanceUnavailable: true });
    assert.match(unavailable, /Wartungsplan nicht verfügbar/);
    assert.doesNotMatch(unavailable, /Bearbeiten|Testdatensatz/);
});

test('public history distinguishes no data, maintenance and real 0 ms replies', async () => {
    const { HistoryResults } = await server.ssrLoadModule('/src/components/status/StatusHistory.jsx');
    const renderHistory = rows => renderToStaticMarkup(React.createElement(HistoryResults, { rows }));
    assert.match(renderHistory([]), /Noch keine Messungen/);
    const generatedAt = '2026-12-01T10:04:00Z';
    const point = { startsAt: '2026-12-01T10:00:00Z', samples: 0, reachable: 0, responseTimeSumMs: 0, maintenanceSamples: 4 };
    const rows = point => historyRows({ generatedAt, bucketSeconds: 3600, services: [
        { monitorId: 'test', regionId: 'global', displayName: 'Testdatensatz', points: [point] }
    ] }, 1);
    const html = renderHistory(rows(point));
    assert.match(html, /Nur Wartung/);
    assert.match(html, /Keine Daten/);
    assert.doesNotMatch(html, /0 ms|100.?.%/);
    assert.match(renderHistory(rows({ ...point, samples: 1, reachable: 1 })), /0 ms/);
});
