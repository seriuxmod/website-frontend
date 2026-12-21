import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { tableFeatures, useTable } from '@tanstack/react-table';
import { FaCircleNodes, FaCopy, FaEye, FaEyeSlash, FaKey, FaPlus, FaShieldHalved } from 'react-icons/fa6';
import { getSessionGeneration } from '../../../lib/auth';
import { credentialsJson, networkAdminApi } from '../../../lib/networkAdminApi';
import {
    AdminManagementEmpty,
    AdminManagementLoading,
    AdminManagementPage,
    AdminPagination,
    AdminPanel,
    StatusPill,
    columnHelper,
    formatDate,
    useAdminResource
} from './AdminManagementShared';
import { ServerSearch, useServerSearch } from './SocialAdminShared';

const SIZE = 20;
const TABLE = tableFeatures({});
const ACTIONS = {
    create: [
        'Netzwerk freigeben',
        'Freigeben und Schlüssel erstellen',
        'Der Betreiber kann Online-Spieler für SocialClub anmelden. Stelle den Zugang nur einem geprüften Netzwerk aus.'
    ],
    rotate: [
        'Secret erneuern',
        'Neues Secret erstellen',
        'Das bisherige Secret und bestehende Zugriffstokens werden ungültig. Ersetze den Schlüssel anschließend auf allen Proxys dieses Netzwerks.'
    ],
    disable: [
        'Zugang sperren',
        'Netzwerk sperren',
        'SocialClub sperrt die Anmeldung für dieses Netzwerk und entwertet seine Zugriffstokens. Die sozialen Daten bleiben erhalten.'
    ],
    enable: [
        'Zugang wieder freigeben',
        'Zugang freigeben',
        'Das Netzwerk kann mit seinen aktuellen Zugangsdaten wieder Online-Spieler anmelden. Bei einem verlorenen Secret erneuere es zuerst.'
    ]
};

function CopyButton({ label, value }) {
    const [feedback, setFeedback] = useState('');
    async function copy() {
        try {
            await navigator.clipboard.writeText(value);
            setFeedback('Kopiert');
        } catch {
            setFeedback('Bitte manuell kopieren.');
        }
    }
    return (
        <span className="inline-flex flex-wrap items-center gap-2">
            <button type="button" className="sx-btn sx-btn--secondary sx-btn--sm" onClick={copy}>
                <FaCopy /> {label}
            </button>
            <span className="text-xs text-zinc-300" role="status">
                {feedback}
            </span>
        </span>
    );
}

function KeyReceipt({ credentials, close }) {
    const [visible, setVisible] = useState(false);
    const network = credentials.integration;
    return (
        <>
            <p className="eyebrow">Einmalige Ausgabe</p>
            <h3 id="network-heading" className="mt-3 break-words font-display text-2xl font-bold">
                {network.name}
            </h3>
            <p className="mt-3 text-sm leading-6 text-zinc-300">
                Sichere das Secret jetzt. Nach dem Schließen kannst du es nur noch ersetzen.
            </p>
            {network.status === 'DISABLED' && (
                <p className="mt-3 text-sm text-amber-300">Der Zugang bleibt gesperrt.</p>
            )}
            <div className="my-5 space-y-4 rounded-2xl border border-white/10 bg-black/30 p-4">
                <div>
                    <span className="text-xs font-bold tracking-wider text-zinc-400">CLIENT_ID</span>
                    <code className="mt-1 block select-all break-all text-sm text-zinc-100">{network.clientId}</code>
                </div>
                <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold tracking-wider text-zinc-400">CLIENT_SECRET</span>
                        <button
                            className="sx-btn sx-btn--ghost sx-btn--sm"
                            onClick={() => setVisible((v) => !v)}
                            type="button"
                        >
                            {visible ? (
                                <>
                                    <FaEyeSlash /> Secret verbergen
                                </>
                            ) : (
                                <>
                                    <FaEye /> Secret anzeigen
                                </>
                            )}
                        </button>
                    </div>
                    <code className="mt-1 block select-all break-all text-sm text-orange-200">
                        {visible ? credentials.clientSecret : '••••••••••••••••'}
                    </code>
                </div>
            </div>
            <p className="text-sm leading-6 text-zinc-300">
                Übernimm beide Felder in{' '}
                <code className="break-all text-orange-200">plugins/socialclub/configuration.json</code> auf jedem Proxy
                oder dem eigenständigen Spigot-Server. Behalte je Proxy eine eigene <code>nodeId</code>.
            </p>
            <p className="mt-2 text-xs leading-5 text-zinc-400">
                Die Kopie enthält das Secret im Klartext. Auf Unterservern hinter einem Proxy bleiben beide Felder leer.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <CopyButton label="JSON kopieren" value={credentialsJson(credentials)} />
                <button type="button" className="sx-btn sx-btn--primary" onClick={close}>
                    Fertig
                </button>
            </div>
        </>
    );
}

function NetworkDialog({ request, working, close, confirm }) {
    const ref = useRef(null);
    const [title, button, description] = ACTIONS[request.kind] || [];
    useEffect(() => {
        const node = ref.current;
        node.showModal();
        return () => node.close();
    }, []);
    return (
        <dialog
            ref={ref}
            aria-labelledby="network-heading"
            onCancel={(e) => {
                e.preventDefault();
                if (!working && !request.credentials) close();
            }}
            className="fixed inset-0 m-auto max-h-[90dvh] w-[min(34rem,92vw)] overflow-auto rounded-3xl border border-white/10 bg-[#15161d] p-5 text-white shadow-2xl backdrop:bg-black/75 sm:p-7"
        >
            {request.credentials ? (
                <KeyReceipt credentials={request.credentials} close={close} />
            ) : (
                <>
                    <p className="eyebrow">SocialClub</p>
                    <h3 id="network-heading" className="mt-3 font-display text-2xl font-bold">
                        {title}
                    </h3>
                    <div className="my-4 break-words rounded-2xl bg-black/25 p-4">
                        <b>{request.name}</b>
                        {request.clientId && (
                            <code className="mt-1 block break-all text-xs text-zinc-400">{request.clientId}</code>
                        )}
                    </div>
                    <p className="text-sm leading-6 text-zinc-300">{description}</p>
                    <div className="mt-6 flex flex-wrap justify-end gap-3">
                        <button type="button" className="sx-btn sx-btn--ghost" disabled={working} onClick={close}>
                            Abbrechen
                        </button>
                        <button
                            type="button"
                            className={
                                'sx-btn ' +
                                (['disable', 'rotate'].includes(request.kind) ? 'sx-btn--danger' : 'sx-btn--primary')
                            }
                            disabled={working}
                            onClick={confirm}
                        >
                            {working ? 'Wird verarbeitet …' : button}
                        </button>
                    </div>
                </>
            )}
        </dialog>
    );
}

function Networks({ items, ask }) {
    const columns = useMemo(
        () =>
            columnHelper.columns([
                columnHelper.accessor('name', {
                    header: 'Netzwerk',
                    cell: (c) => (
                        <div>
                            <strong className="break-all text-sm text-zinc-100">{c.getValue()}</strong>
                            <div className="mt-1 text-xs text-zinc-400">
                                Erstellt am {formatDate(c.row.original.createdAt, false)}
                            </div>
                        </div>
                    )
                }),
                columnHelper.accessor('status', {
                    header: 'Plugin-Zugang',
                    cell: (c) =>
                        c.getValue() === 'ACTIVE' ? (
                            <StatusPill
                                value="Freigegeben"
                                tone="border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
                            />
                        ) : (
                            <StatusPill value={c.getValue() === 'DISABLED' ? 'Gesperrt' : 'Unbekannt'} />
                        )
                }),
                columnHelper.accessor('clientId', {
                    header: 'Client-ID',
                    cell: (c) => <code className="select-all break-all text-xs text-zinc-300">{c.getValue()}</code>
                }),
                columnHelper.display({
                    id: 'actions',
                    header: 'Aktionen',
                    cell: (c) => {
                        const row = c.row.original;
                        const enabled = row.status === 'ACTIVE';
                        const unknown = !row.generation || (!enabled && row.status !== 'DISABLED');
                        return (
                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    className="sx-btn sx-btn--secondary sx-btn--sm"
                                    disabled={unknown}
                                    onClick={() => ask({ ...row, kind: 'rotate' })}
                                >
                                    <FaKey /> Secret erneuern
                                </button>
                                <button
                                    type="button"
                                    className={'sx-btn sx-btn--sm ' + (enabled ? 'sx-btn--danger' : 'sx-btn--primary')}
                                    disabled={unknown}
                                    onClick={() => ask({ ...row, kind: enabled ? 'disable' : 'enable' })}
                                >
                                    {enabled ? 'Sperren' : 'Freigeben'}
                                </button>
                            </div>
                        );
                    }
                })
            ]),
        [ask]
    );
    const table = useTable({ features: TABLE, columns, data: items });
    return (
        <table className="block w-full text-left xl:table">
            <thead className="hidden text-[10px] uppercase tracking-widest text-zinc-400 xl:table-header-group">
                {table.getHeaderGroups().map((group) => (
                    <tr key={group.id}>
                        {group.headers.map((header) => (
                            <th className="px-5 py-4" key={header.id}>
                                <table.FlexRender header={header} />
                            </th>
                        ))}
                    </tr>
                ))}
            </thead>
            <tbody className="block xl:table-row-group">
                {table.getRowModel().rows.map((row) => (
                    <tr
                        key={row.original.integrationId}
                        className="grid gap-3 border-t border-white/[.06] p-5 xl:table-row"
                    >
                        {row.getAllCells().map((cell) => (
                            <td key={cell.id} className="min-w-0 xl:px-5 xl:py-5">
                                <table.FlexRender cell={cell} />
                            </td>
                        ))}
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

export default function NetworksAdminView() {
    const [page, setPage] = useState(0);
    const [search, setSearch] = useState('');
    const [query, debouncer] = useServerSearch(search);
    const [name, setName] = useState('');
    const [dialog, setDialog] = useState(null);
    const [working, setWorking] = useState(false);
    const [message, setMessage] = useState(null);
    const writing = useRef(false);
    const loader = useCallback(() => networkAdminApi.list(query, page, SIZE), [query, page]);
    const resource = useAdminResource(loader, [loader]);
    const invalid = name.trim().length < 3 || name.trim().length > 80 || /[\u0000-\u001f\u007f-\u009f]/.test(name);
    useEffect(() => {
        const clear = () => setDialog(null);
        window.addEventListener('pagehide', clear);
        return () => window.removeEventListener('pagehide', clear);
    }, []);

    async function confirm() {
        if (writing.current || !dialog || dialog.credentials) return;
        const epoch = getSessionGeneration();
        writing.current = true;
        setWorking(true);
        setMessage(null);
        try {
            const create = dialog.kind === 'create';
            const issue = create || dialog.kind === 'rotate';
            const result = create
                ? await networkAdminApi.create(dialog.name)
                : issue
                  ? await networkAdminApi.rotate(dialog)
                  : await networkAdminApi.setEnabled(dialog, dialog.kind === 'enable');
            if (epoch !== getSessionGeneration()) return;
            if (issue) {
                if (!result.integration?.clientId || !result.clientSecret)
                    throw new Error('Zugangsdaten unvollständig. Prüfe den Zugang und erneuere das Secret.');
                setDialog({ credentials: result });
                if (create) {
                    setName('');
                    setSearch('');
                    setPage(0);
                }
            } else {
                setDialog(null);
                setMessage({
                    text: result.name + (result.status === 'ACTIVE' ? ' wurde freigegeben.' : ' wurde gesperrt.')
                });
            }
        } catch (error) {
            if (epoch !== getSessionGeneration()) return;
            setDialog(null);
            setMessage({ text: error.message, error: true });
        } finally {
            writing.current = false;
            setWorking(false);
            if (epoch === getSessionGeneration()) resource.reload();
        }
    }

    return (
        <>
            <AdminManagementPage
                eyebrow="SOCIALCLUB"
                title="Servernetzwerke"
                icon={FaCircleNodes}
                backend="Social-Service"
                connectionLabel={resource.error ? 'Abfrage fehlgeschlagen' : undefined}
                description="Verwalte, welche Minecraft-Netzwerke das SocialClub-Plugin verwenden dürfen."
                error={resource.error}
                loading={resource.loading}
                onRetry={resource.reload}
            >
                {message && (
                    <p
                        role={message.error ? 'alert' : 'status'}
                        className={'mb-5 text-sm ' + (message.error ? 'text-red-300' : 'text-emerald-300')}
                    >
                        {message.text}
                    </p>
                )}
                <section className="grid min-w-0 gap-6 2xl:grid-cols-[minmax(0,1fr)_22rem]">
                    <AdminPanel className="min-w-0" eyebrow="ZUGÄNGE" title="Registrierte Netzwerke">
                        <div className="min-w-0 p-4 [&>label]:min-w-0">
                            <ServerSearch
                                value={search}
                                onChange={(value) => {
                                    setSearch(value);
                                    setPage(0);
                                }}
                                pending={debouncer.state.isPending}
                                placeholder="Name oder Client-ID suchen …"
                            />
                        </div>
                        {resource.loading || !resource.data ? (
                            <AdminManagementLoading title="Servernetzwerke werden geladen" />
                        ) : resource.data.items.length ? (
                            <>
                                <Networks items={resource.data.items} ask={setDialog} />
                                <AdminPagination
                                    page={page}
                                    size={SIZE}
                                    total={resource.data.totalElements}
                                    onPage={setPage}
                                />
                            </>
                        ) : (
                            <AdminManagementEmpty
                                title={query ? 'Kein Treffer' : 'Noch kein Netzwerk freigegeben'}
                                text={
                                    query
                                        ? 'Prüfe den Namen oder die Client-ID.'
                                        : 'Lege den ersten Zugang mit dem Namen des Servernetzwerks an.'
                                }
                            />
                        )}
                    </AdminPanel>
                    <AdminPanel className="min-w-0 self-start" eyebrow="NEUER ZUGANG" title="Netzwerk hinzufügen">
                        <form
                            className="space-y-5 p-5"
                            onSubmit={(event) => {
                                event.preventDefault();
                                if (!invalid && !working && !resource.loading)
                                    setDialog({ kind: 'create', name: name.trim() });
                            }}
                        >
                            <label className="admin-forum-field">
                                <span>Netzwerkname</span>
                                <input
                                    className="admin-forum-input w-full"
                                    value={name}
                                    onChange={(event) => setName(event.target.value)}
                                    required
                                    minLength={3}
                                    maxLength={80}
                                    autoComplete="off"
                                    placeholder="z. B. Lobby-Netzwerk"
                                    aria-describedby="network-hint"
                                />
                            </label>
                            <p id="network-hint" className="text-xs leading-5 text-zinc-400">
                                3 bis 80 Zeichen. Gib nur Netzwerke frei, deren Betreiber du kennst.
                            </p>
                            <button
                                type="submit"
                                className="sx-btn sx-btn--primary w-full"
                                disabled={invalid || working || resource.loading}
                            >
                                <FaPlus /> Netzwerk freigeben
                            </button>
                            <div className="flex gap-3 border-t border-white/[.08] pt-4 text-xs leading-5 text-zinc-400">
                                <FaShieldHalved className="mt-1 shrink-0 text-orange-300" />
                                Client-ID und Secret erhältst du nach der Bestätigung. Das Secret wird nur einmal
                                ausgegeben.
                            </div>
                        </form>
                    </AdminPanel>
                </section>
            </AdminManagementPage>
            {dialog && (
                <NetworkDialog
                    key={dialog.credentials ? 'receipt' : dialog.kind}
                    request={dialog}
                    working={working}
                    close={() => setDialog(null)}
                    confirm={confirm}
                />
            )}
        </>
    );
}
