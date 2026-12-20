// Only GetAdminSummary.swarmServices describes Docker tasks. Probe targets can
// carry synthetic 1/1 counters even when the Docker integration is disabled.
export function replicaStacks(summary) {
    const stacks = new Map();
    for (const service of summary?.swarmServices ?? []) {
        if (!['replicated', 'global'].includes(service.swarmMode)) continue;
        const name = service.stackName || summary.stackName || 'Ohne Stacknamen';
        if (!stacks.has(name)) stacks.set(name, []);
        stacks.get(name).push(service);
    }

    const result = [];
    for (const [stackName, services] of stacks) {
        // A partial sum would misrepresent the total number of replicas.
        if (!services.every(service => isCount(service.runningReplicas) && isCount(service.desiredReplicas))) continue;
        const running = services.reduce((total, service) => total + service.runningReplicas, 0);
        const desired = services.reduce((total, service) => total + service.desiredReplicas, 0);
        result.push({ stackName, services, running, desired });
    }
    return result;
}

function isCount(value) {
    return Number.isSafeInteger(value) && value >= 0;
}
