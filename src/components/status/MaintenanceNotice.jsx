import { FaClock, FaScrewdriverWrench } from 'react-icons/fa6';

const formatter = new Intl.DateTimeFormat('de-DE', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short'
});

export default function MaintenanceNotice({ item, children }) {
    const active = item.state === 'ACTIVE';
    const Icon = active ? FaScrewdriverWrench : FaClock;
    return (
        <article className={`min-w-0 rounded-2xl border px-5 py-4 [overflow-wrap:anywhere] ${active
            ? 'border-sky-400/25 bg-sky-400/[.055]' : 'border-white/[.08] bg-white/[.025]'}`}>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                <strong className={`inline-flex items-center gap-2 ${active ? 'text-sky-300' : 'text-orange-300'}`}>
                    <Icon aria-hidden="true" /> {active ? 'Laufende Wartung' : 'Geplante Wartung'}
                </strong>
                <span className="text-zinc-400">
                    <time dateTime={item.startsAt}>{formatter.format(new Date(item.startsAt))}</time>
                    {' bis '}
                    <time dateTime={item.endsAt}>{formatter.format(new Date(item.endsAt))}</time>
                </span>
            </div>
            <h4 className="mt-3 text-base font-bold text-white">{item.title}</h4>
            {item.description && <p className="mt-1 whitespace-pre-line text-sm leading-6 text-zinc-300">{item.description}</p>}
            <ul aria-label="Betroffene Bereiche" className="mt-3 flex flex-wrap gap-2">
                {item.scopes.map(scope => (
                    <li key={scope.id} className="rounded-lg border border-white/[.08] bg-black/20 px-2.5 py-1 text-xs text-zinc-300">
                        {scope.kind === 'GROUP' ? 'Gruppe · ' : ''}{scope.label}
                    </li>
                ))}
            </ul>
            {children}
        </article>
    );
}
