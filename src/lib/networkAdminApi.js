import { Code } from '@connectrpc/connect';
import { NetworkIntegrationAdminService } from '../gen/seriuxmod/social/v1/network_admin_service_pb.js';
import { websiteRpc } from './grpc/websiteRpc.js';

const version = (network) => ({ integrationId: network.integrationId, expectedGeneration: network.generation });

async function request(method, body) {
    try {
        return await websiteRpc(NetworkIntegrationAdminService, method, body);
    } catch (reason) {
        // Never render upstream messages verbatim in a credentials screen.
        const message = {
            [Code.Aborted]: 'Der Zugang wurde zwischenzeitlich geändert. Bitte prüfe den aktuellen Stand.',
            [Code.FailedPrecondition]: 'Der Zugang wurde geändert. Bitte prüfe den aktuellen Stand.',
            [Code.InvalidArgument]: 'Die Angaben sind ungültig. Bitte prüfe den Netzwerknamen.',
            [Code.AlreadyExists]: 'Dieses Netzwerk ist bereits registriert.',
            [Code.PermissionDenied]: 'Dir fehlt die Berechtigung für Servernetzwerke.',
            [Code.Unauthenticated]: 'Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.',
            [Code.ResourceExhausted]: 'Zu viele Anfragen. Bitte versuche es später erneut.'
        }[reason.code];
        throw new Error(
            message ||
                (method === 'listIntegrations'
                    ? 'Die Servernetzwerke sind gerade nicht verfügbar.'
                    : 'Das Ergebnis ist unklar. Prüfe den aktuellen Stand vor einer erneuten Änderung. Bei verlorenem Secret kannst du einen neuen Schlüssel erstellen.')
        );
    }
}

export const networkAdminApi = {
    list: (query, page, size) => request('listIntegrations', { query: query.trim(), page, size }),
    create: (name) => request('createIntegration', { name: name.trim() }),
    rotate: (network) => request('rotateSecret', version(network)),
    setEnabled: (network, enabled) => request('setEnabled', { ...version(network), enabled })
};

export function credentialsJson(credentials) {
    const { clientId } = credentials.integration;
    return JSON.stringify({ CLIENT_ID: clientId, CLIENT_SECRET: credentials.clientSecret }, null, 2);
}
