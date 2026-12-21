import test from 'node:test';
import assert from 'node:assert/strict';
import { installPeer } from './grpc-peer.mjs';
import { networkAdminApi as api, credentialsJson } from '../src/lib/networkAdminApi.js';
import { NetworkIntegrationAdminService as service } from '../src/gen/seriuxmod/social/v1/network_admin_service_pb.js';

test('SocialClub admin uses authenticated RPCs, copies only plugin fields and never stores the secret', async () => {
    const peer = installPeer();
    const before = [...peer.storage];
    const integration = { integrationId: 'network', clientId: 'client', name: 'Test', status: 1, generation: 'v1' };
    const version = { integrationId: 'network', expectedGeneration: 'v1' };
    try {
        const created = await peer.call(service, 'createIntegration', { name: 'Test' }, () => api.create(' Test '),
            { integration, clientSecret: 'synthetic' });
        assert.deepEqual(JSON.parse(credentialsJson(created)), { CLIENT_ID: 'client', CLIENT_SECRET: 'synthetic' });
        const page = await peer.call(service, 'listIntegrations', { query: 'Test', page: 1, size: 10 },
            () => api.list(' Test ', 1, 10), { items: [integration], totalElements: 11n });
        assert.equal(page.totalElements, 11);
        assert.equal(page.items[0].status, 'ACTIVE');
        assert.equal('clientSecret' in page.items[0], false);
        const disabled = await peer.call(service, 'setEnabled', { ...version, enabled: false },
            () => api.setEnabled(page.items[0], false), { ...integration, status: 2, generation: 'v2' });
        assert.equal(disabled.status, 'DISABLED');
        const rotated = await peer.call(service, 'rotateSecret', { ...version, expectedGeneration: 'v2' },
            () => api.rotate(disabled), { integration: { ...integration, status: 2, generation: 'v3' }, clientSecret: 'new' });
        assert.equal(rotated.clientSecret, 'new');
        assert.equal(rotated.integration.status, 'DISABLED');
        await peer.call(service, 'setEnabled', { ...version, expectedGeneration: 'v3', enabled: true },
            () => api.setEnabled(rotated.integration, true), integration);
        await peer.call(service, 'rotateSecret', version,
            () => assert.rejects(api.rotate(page.items[0]), /zwischenzeitlich geändert/), {}, { code: 10 });
        assert.equal(peer.paths.length, 6);
        assert.deepEqual([...peer.storage], before);
    } finally { peer.restore(); }
});
