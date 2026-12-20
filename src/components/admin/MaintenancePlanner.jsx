import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from '@tanstack/react-form';
import { FaCalendarPlus } from 'react-icons/fa6';
import { statusAdminApi } from '../../lib/statusAdminApi.js';
import { liveMaintenance, localMinute, maintenanceRequest, toggleScope } from '../../lib/statusMaintenance.js';
import MaintenanceNotice from '../status/MaintenanceNotice.jsx';
import { AdminEmptyState, AdminUnavailableState } from './AdminUi.jsx';
import { TeamAreaField, TeamCheckField, TeamTextField } from './team/AdminTeamShared.jsx';

const SCOPE_GROUPS = [
    ['ALL', 'Plattform'], ['WEBSITE', 'Webseite'], ['GROUP', 'Dienstgruppen'], ['SERVICE', 'Einzelne Dienste']
];

function ScopePicker({ form, scopes }) {
    return (
        <form.Field name="scopeIds">
            {field => (
                <fieldset className="min-w-0">
                    <legend className="font-bold text-white">Geltungsbereich</legend>
                    <p className="mb-4 mt-1 text-xs leading-5 text-zinc-400">
                        Du kannst mehrere Bereiche kombinieren. Die gesamte Plattform ersetzt jede Einzelauswahl.
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                        {SCOPE_GROUPS.map(([kind, label]) => {
                            const items = scopes.filter(scope => scope.kind === kind);
                            if (!items.length) return null;
                            return (
                                <fieldset key={kind} className="min-w-0">
                                    <legend className="mb-2 text-xs font-semibold text-zinc-400">{label}</legend>
                                    <div className="grid max-h-56 gap-1 overflow-y-auto">
                                        {items.map(scope => {
                                            const checked = field.state.value.includes(scope.id);
                                            return (
                                                <label key={scope.id} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm [overflow-wrap:anywhere] ${checked
                                                    ? 'border-orange-400/30 bg-orange-400/[.07] text-orange-200'
                                                    : 'border-white/[.07] text-zinc-300 hover:bg-white/[.035]'}`}>
                                                    <input type="checkbox" className="h-4 w-4 shrink-0 accent-orange-500" checked={checked}
                                                        onChange={() => field.handleChange(toggleScope(field.state.value, scope, scopes))} />
                                                    {scope.label}
                                                </label>
                                            );
                                        })}
                                    </div>
                                </fieldset>
                            );
                        })}
                    </div>
                </fieldset>
            )}
        </form.Field>
    );
}

function Editor({ draft, scopes, busy, onClose, onSave, blocked }) {
    const [error, setError] = useState('');
    const active = draft.state === 'ACTIVE';
    const [defaults] = useState(() => ({
        title: draft.title ?? '', description: draft.description ?? '',
        immediate: false, start: draft.startsAt ? localMinute(draft.startsAt) : '',
        end: draft.endsAt ? localMinute(draft.endsAt) : '',
        scopeIds: draft.scopes?.map(scope => scope.id) ?? []
    }));
    const form = useForm({
        defaultValues: defaults,
        onSubmit: async ({ value }) => {
            if (blocked || busy) return;
            setError('');
            try {
                await onSave(maintenanceRequest(draft, value, scopes));
            } catch (reason) {
                setError(reason.message);
            }
        }
    });
    return (
        <form className="my-4 rounded-2xl border border-white/[.08] bg-black/15 p-4 sm:p-6"
            onSubmit={event => { event.preventDefault(); form.handleSubmit(); }}>
            <h4 className="font-display text-lg font-bold text-white">{draft.revision ? 'Ankündigung bearbeiten' : 'Wartung ankündigen'}</h4>
            <p className="mb-5 mt-1 text-sm leading-6 text-zinc-400">
                Titel, Beschreibung, Zeitraum und betroffene Bereiche erscheinen sofort auf der öffentlichen Statusseite.
                Die Ankündigung schaltet keine Dienste ab.
            </p>
            <fieldset disabled={busy || Boolean(blocked)} className="grid min-w-0 gap-6 [color-scheme:dark] [&_.admin-forum-field]:min-w-0 [&_.admin-forum-input]:min-w-0 lg:grid-cols-2">
                <div className="grid min-w-0 content-start gap-4">
                    <TeamTextField form={form} name="title" label="Titel" required max={120} />
                    <TeamAreaField form={form} name="description" label="Beschreibung (optional)" rows={3} maxLength={1500} />
                    {active ? <p className="text-sm text-sky-300">Die Wartung läuft. Der Beginn bleibt unverändert.</p>
                        : <TeamCheckField form={form} name="immediate" label="Sofort beginnen" />}
                    <form.Subscribe selector={state => state.values.immediate}>
                        {immediate => (
                            <div className="grid min-w-0 gap-3 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                                {!active && !immediate && <TeamTextField form={form} type="datetime-local" name="start" label="Beginn" required />}
                                <TeamTextField form={form} type="datetime-local" name="end" label="Ende" required />
                            </div>
                        )}
                    </form.Subscribe>
                    <p className="text-xs text-zinc-400">Ortszeit · {Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
                </div>
                <ScopePicker form={form} scopes={scopes} />
            </fieldset>
            {(blocked || error) && <p className="mt-4 text-sm text-red-300" role="alert">{blocked || error}</p>}
            <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-white/[.07] pt-5">
                <button type="button" className="sx-btn sx-btn--secondary sx-btn--sm" disabled={busy} onClick={onClose}>Abbrechen</button>
                <button type="submit" className="sx-btn sx-btn--primary sx-btn--sm" disabled={busy || Boolean(blocked)}>
                    {busy ? 'Wird gespeichert …' : draft.revision ? 'Änderungen veröffentlichen' : 'Ankündigung veröffentlichen'}
                </button>
            </div>
        </form>
    );
}

export default function MaintenancePlanner({ summary, onRefresh, stale }) {
    const [draft, setDraft] = useState(null);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState(null);
    const scopes = summary.maintenanceScopes;
    const windows = liveMaintenance(summary.maintenance);
    const unavailable = stale || summary.maintenanceUnavailable;
    const current = draft && windows.find(item => item.id === draft.id);
    const blocked = unavailable ? 'Bitte aktualisiere den Wartungsplan vor dem Speichern.'
        : draft?.revision && (draft.revision !== current?.revision || draft.state !== current?.state)
            ? 'Diese Wartung hat sich inzwischen geändert. Bitte öffne sie erneut.'
            : draft?.scopes?.some(scope => !scopes.some(target => target.id === scope.id))
                ? 'Ein betroffener Bereich ist nicht mehr verfügbar. Bitte aktualisiere den Wartungsplan.'
                : '';
    function edit(item) {
        setFeedback(null);
        setDraft(item);
    }
    async function apply(action, message) {
        if (busy) return;
        setBusy(true);
        setFeedback(null);
        try {
            await action();
            setDraft(null);
            setFeedback({ message });
        } catch (reason) {
            setFeedback({ error: true, message: reason.status === 409
                ? 'Diese Wartung hat sich inzwischen geändert. Bitte prüfe den aktuellen Stand.'
                : reason.message });
        } finally {
            // A transport failure can also occur after the server accepted the change.
            await onRefresh();
            setBusy(false);
        }
    }
    function cancel(item) {
        const active = item.state === 'ACTIVE';
        if (!window.confirm(`Wartung „${item.title}“ wirklich ${active ? 'jetzt beenden' : 'absagen'}?`)) return;
        apply(() => statusAdminApi.cancelMaintenance(item), active ? 'Wartung beendet.' : 'Ankündigung abgesagt.');
    }
    return (
        <section className="rounded-[28px] border border-white/[.07] bg-[#111218] p-5 sm:p-6" aria-label="Wartungsplanung">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <p className="eyebrow">Öffentliche Statusseite</p>
                    <h3 className="mt-2 font-display text-xl font-bold">Wartungsarbeiten</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Link className="sx-btn sx-btn--ghost sx-btn--sm" to="/status">Status und Verlauf ansehen →</Link>
                    {!draft && scopes.length > 0 && (
                        <button type="button" className="sx-btn sx-btn--primary sx-btn--sm" disabled={busy || unavailable}
                            onClick={() => edit({ id: crypto.randomUUID(), revision: 0 })}>
                            <FaCalendarPlus aria-hidden="true" /> Wartung ankündigen
                        </button>
                    )}
                </div>
            </div>
            {draft && <Editor draft={draft} scopes={scopes} busy={busy} blocked={blocked} onClose={() => edit(null)}
                onSave={request => apply(() => statusAdminApi.saveMaintenance(request), 'Ankündigung veröffentlicht.')} />}
            {feedback && <p className={`mt-4 text-sm ${feedback.error ? 'text-red-300' : 'text-emerald-300'}`}
                role={feedback.error ? 'alert' : 'status'}>{feedback.message}</p>}
            <div className="mt-5 grid gap-3">
                {unavailable ? <AdminUnavailableState title="Wartungsplan nicht verfügbar" onRetry={onRefresh} />
                    : !scopes.length ? <AdminEmptyState title="Keine Wartungsbereiche verfügbar" text="Der Statusdienst meldet derzeit keine auswählbaren Bereiche." />
                    : !windows.length ? <AdminEmptyState title="Keine Wartungen angekündigt" text="Hier erscheinen laufende und geplante Wartungsarbeiten." />
                    : windows.map(item => (
                        <MaintenanceNotice key={item.id} item={item}>
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                                <button type="button" className="sx-btn sx-btn--secondary sx-btn--sm" disabled={busy || Boolean(draft)}
                                    onClick={() => edit(item)}>Bearbeiten</button>
                                <button type="button" className="sx-btn sx-btn--danger sx-btn--sm" disabled={busy || Boolean(draft)}
                                    onClick={() => cancel(item)}>{item.state === 'ACTIVE' ? 'Jetzt beenden' : 'Absagen'}</button>
                            </div>
                        </MaintenanceNotice>
                    ))}
            </div>
        </section>
    );
}
