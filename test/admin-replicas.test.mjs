import test from 'node:test';
import assert from 'node:assert/strict';
import { replicaStacks } from '../src/lib/adminReplicas.js';

test('only Docker inventory contributes replica counts', () => {
    const probe = { swarmMode: 'external', runningReplicas: 1, desiredReplicas: 1 };
    const missing = { swarmMode: 'missing', runningReplicas: 0, desiredReplicas: 0 };
    assert.deepEqual(replicaStacks(null), []);
    assert.deepEqual(replicaStacks({ services: [probe], readiness: { ready: 1, total: 1 } }), []);
    assert.deepEqual(replicaStacks({ swarmServices: [probe, missing] }), []);
});

test('each stack totals running and desired tasks while preserving individual services', () => {
    const auth = { serviceName: 'auth', swarmMode: 'replicated', runningReplicas: 2, desiredReplicas: 4 };
    const proxy = { stackName: 'api', serviceName: 'proxy', swarmMode: 'global', runningReplicas: 1, desiredReplicas: 1 };
    const worker = { stackName: 'tasks', serviceName: 'worker', swarmMode: 'replicated', runningReplicas: 0, desiredReplicas: 0 };
    const summary = { stackName: 'api', swarmServices: [auth, worker, proxy] };
    assert.deepEqual(replicaStacks(summary), [
        { stackName: 'api', services: [auth, proxy], running: 3, desired: 5 },
        { stackName: 'tasks', services: [worker], running: 0, desired: 0 }
    ]);
});

test('incomplete counts cannot produce a partial total', () => {
    const auth = { swarmMode: 'replicated', runningReplicas: 2, desiredReplicas: 4 };
    for (const invalid of [undefined, null, -1, 0.5]) {
        assert.deepEqual(replicaStacks({ swarmServices: [auth, { ...auth, desiredReplicas: invalid }] }), []);
        assert.deepEqual(replicaStacks({ swarmServices: [auth, { ...auth, runningReplicas: invalid }] }), []);
    }
});
