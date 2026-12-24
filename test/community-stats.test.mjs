import assert from 'node:assert/strict';
import test from 'node:test';
import { CommunityStatsService } from '../src/gen/seriuxmod/user/v1/community_stats_service_pb.js';
import { getCommunityStats } from '../src/lib/grpc/identityClients.js';
import { installPeer } from './grpc-peer.mjs';

test('footer requests only anonymous totals, preserving bigint precision, zero and server time', async t => {
    const peer = installPeer();
    t.after(() => peer.restore());
    const snapshot = { profiles: 9007199254740993n, textures: 0n, asOf: { seconds: 1n, nanos: 123000000 } };
    const stats = await peer.call(CommunityStatsService, 'getCommunityStats', {}, getCommunityStats, snapshot, { public: true });
    assert.deepEqual(stats, { profiles: snapshot.profiles, textures: 0n, asOf: '1970-01-01T00:00:01.123Z' });
    assert.deepEqual(peer.paths, ['/seriuxmod.user.v1.CommunityStatsService/GetCommunityStats']);
});

test('footer rejects missing timestamps and propagates outages instead of reporting zero', async t => {
    const peer = installPeer();
    t.after(() => peer.restore());
    const call = code => peer.call(CommunityStatsService, 'getCommunityStats', {}, getCommunityStats, {}, { public: true, code });
    await assert.rejects(call(0), /Ungültiger Datenstand/);
    await assert.rejects(call(14), error => error.code === 14);
});
