import { StatusService } from '../gen/seriuxmod/status/v1/status_service_pb.js';
import { websiteRpc as rpc } from './grpc/websiteRpc.js';

// Older servers include replica counts, and proto3 clients can synthesize zeroes
// for omitted fields. Neither belongs in a public view, including regional views.
function publicState(state) {
    return state === 'SCALED_DOWN' ? 'PAUSED' : state;
}

function publicService({ desiredReplicas, runningReplicas, ...service }) {
    return { ...service, state: publicState(service.state), healthStatus: publicState(service.healthStatus) };
}

function publicIncident(incident) {
    switch (incident.type) {
        case 'REPLICA_GAP':
            return { ...incident, type: 'LIMITED_AVAILABILITY', message: 'Der Dienst ist eingeschränkt verfügbar.' };
        case 'NO_RUNNING_REPLICA':
            return { ...incident, type: 'SERVICE_UNAVAILABLE', message: 'Der Dienst ist derzeit nicht erreichbar.' };
        case 'SCALED_DOWN':
            return { ...incident, type: 'SERVICE_PAUSED', message: 'Der Dienst ist derzeit pausiert.' };
        case 'SERVICE_NOT_FOUND':
            return { ...incident, type: 'SERVICE_MISSING', message: 'Der Dienst ist derzeit nicht verfügbar.' };
        default:
            return incident;
    }
}

function publicSummary(summary) {
    return {
        ...summary,
        overallStatus: publicState(summary.overallStatus),
        services: summary.services.map(publicService),
        incidents: summary.incidents.map(publicIncident),
        ...(summary.regions && { regions: summary.regions.map(publicSummary) })
    };
}

export const statusApi = {
    summary: signal => rpc(StatusService, 'getSummary', {}, { public: true, signal }).then(publicSummary),
    history: (days, regionId = '', signal) => rpc(StatusService, 'getStatusHistory', { days, regionId }, { public: true, signal }),
    regions: signal => rpc(StatusService, 'listRegions', {}, { public: true, signal }).then(value => value.regions),
    region: (regionId, signal) => rpc(StatusService, 'getRegionSummary', { regionId }, { public: true, signal }).then(publicSummary),
    incidents: signal => rpc(StatusService, 'listIncidents', {}, { public: true, signal }).then(value => value.incidents.map(publicIncident))
};
export const statusAdminApi = {
    summary: signal => rpc(StatusService, 'getAdminSummary', {}, { signal }),
    saveMaintenance: request => rpc(StatusService, 'saveMaintenance', request),
    cancelMaintenance: ({ id, revision }) => rpc(StatusService, 'cancelMaintenance', { id, expectedRevision: revision }),
    scaleService: (serviceName, replicas) => rpc(StatusService, 'scaleService', { serviceName, replicas })
};
