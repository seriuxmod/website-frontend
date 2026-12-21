import { useEffect, useRef, useState } from 'react';
import { LuArrowLeftRight, LuDatabase, LuGamepad2, LuGlobe2, LuInfo, LuKeyRound, LuLayers,
    LuLock, LuPause, LuPlay, LuRadio, LuWorkflow } from 'react-icons/lu';
import fox from '../../assets/icon_transparent.png';
import { roleStatus } from './statusModel.js';

const routes = {
    all: ['Alle', 'Schematische Verbindungswege. Die Statuspunkte zeigen den aktuellen Zustand der überwachten Dienste.'],
    login: ['Anmeldung', 'Bei der Anmeldung leitet das Gateway deine Anfrage über OAuth an den Auth-Service weiter.'],
    api: ['API', 'Die Website nutzt gRPC-Web, Launcher und Client nutzen gRPC. Das Gateway wählt den zuständigen Dienst aus.'],
    events: ['Echtzeit', 'Die Dienste senden Ereignisse über Redis. Der Realtime-Service liefert sie an verbundene Nutzer aus.']
};

// Coordinates in the horizontal and vertical layouts. Only monitored targets
// get a status. Entry points are part of the routing diagram, not health probes.
const nodes = [
    { id: 'web', name: 'Website', icon: LuGlobe2, color: '#62b6ff', wide: [9, 94], narrow: [25, 30] },
    { id: 'native', name: 'Launcher & Client', icon: LuGamepad2, color: '#b59aff', wide: [9, 246], narrow: [75, 30] },
    { id: 'router', name: 'SeriuxMod', sub: 'Routing', color: '#ff904f', wide: [28, 170], narrow: [50, 152] },
    { id: 'login', name: 'Anmeldung', sub: 'OAuth', icon: LuLock, color: '#ffbd62', wide: [48, 48], narrow: [20, 287] },
    { id: 'rpc', name: 'API-Gateway', sub: 'gRPC / gRPC-Web', icon: LuArrowLeftRight, color: '#64cfff', wide: [48, 231], narrow: [70, 287] },
    { id: 'auth', name: 'Auth-Service', icon: LuKeyRound, color: '#ffbb68', wide: [69, 48], narrow: [17, 426] },
    { id: 'platform', name: 'Kerndienste', icon: LuLayers, color: '#9e9bff', wide: [69, 170], narrow: [50, 426] },
    { id: 'realtime', name: 'Realtime', icon: LuRadio, color: '#42decb', wide: [69, 292], narrow: [83, 426] },
    { id: 'redis', name: 'Redis', icon: LuDatabase, color: '#ff8276', wide: [90, 231], narrow: [67, 566] }
];
const links = [
    ['web', 'router'], ['native', 'router'],
    ['router', 'login', 'login'], ['login', 'auth', 'login'],
    ['router', 'rpc', 'api events'], ['rpc', 'auth', 'api'],
    ['rpc', 'platform', 'api events'], ['rpc', 'realtime', 'events'],
    ['platform', 'redis', 'events'], ['redis', 'realtime', 'events']
];

function connection(from, to, vertical, size) {
    const reverse = vertical ? from.y > to.y : from.x > to.x;
    const start = reverse ? to : from;
    const end = reverse ? from : to;
    const r = size / 2;
    const x1 = start.x + (vertical ? 0 : r);
    const y1 = start.y + (vertical ? r + (start.sub || start.state ? 48 : 32) : 0);
    const x2 = end.x - (vertical ? 0 : r);
    const y2 = end.y - (vertical ? r : 0);
    const bend = vertical ? (y2 - y1) * 0.58 : (x2 - x1) * 0.58;
    const c1 = vertical ? [x1, y1 + bend] : [x1 + bend, y1];
    const c2 = vertical ? [x2, y2 - bend] : [x2 - bend, y2];
    const path = reverse
        ? `M${x2},${y2} C${c2} ${c1} ${x1},${y1}`
        : `M${x1},${y1} C${c1} ${c2} ${x2},${y2}`;
    return { path, x1, y1, x2, y2, angle: (vertical ? 90 : 0) + (reverse ? 180 : 0), reverse };
}

function Diagram({ services, route, paused }) {
    const host = useRef(null);
    const [width, setWidth] = useState(0);
    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(host.current);
        return () => observer.disconnect();
    }, []);
    const vertical = width > 0 && width < 720;
    const size = vertical ? 48 : width < 930 ? 54 : 62;
    const layout = nodes.map(node => {
        const [left, y] = vertical ? node.narrow : node.wide;
        return { ...node, left, x: left * width / 100, y, state: roleStatus(services, node.id) };
    });
    const byId = new Map(layout.map(node => [node.id, node]));
    const active = links.filter(([, , via]) => !via || route === 'all' || via.split(' ').includes(route));
    const visible = new Set(active.flatMap(([a, b]) => [a, b]));
    return (
        <div ref={host} className="sx-flow-map" data-vertical={vertical} data-paused={paused}
            style={{ '--node-size': size + 'px' }}>
            {width > 0 && <svg aria-hidden="true" width="100%" height="100%">
                {links.map((link, index) => {
                    const [from, to] = link;
                    const { path, x1, y1, x2, y2, angle, reverse } = connection(byId.get(from), byId.get(to), vertical, size);
                    const status = byId.get(to).state;
                    return (
                        <g key={from + '-' + to} className="sx-flow-edge" data-muted={!active.includes(link)}
                            data-tone={status?.tone} data-highlight={route !== 'all' && active.includes(link)}>
                            <path className="sx-flow-track" d={path} />
                            <path className="sx-flow-travel" d={path} pathLength="100" style={{ animationDelay: -index * 0.37 + 's' }} />
                            <circle cx={x1} cy={y1} r="3.6" />
                            <circle cx={x2} cy={y2} r="3.6" />
                            <path className="sx-flow-arrow" d="M-16 -3.4 L-8 0 L-16 3.4 Z"
                                transform={`translate(${reverse ? x1 : x2} ${reverse ? y1 : y2}) rotate(${angle})`} />
                        </g>
                    );
                })}
            </svg>}
            {layout.map(({ id, left, y, color, name, sub, icon: Icon, state }) => (
                <div className="sx-flow-node" key={id} data-muted={!visible.has(id)} data-tone={state?.tone}
                    style={{ left: left + '%', top: y, '--node-color': color }}>
                    <div className="sx-flow-tile">
                        {Icon ? <Icon aria-hidden /> : <img alt="" src={fox} />}
                        {state && <i aria-hidden />}
                    </div>
                    <div className="sx-flow-label">
                        <b>{name}</b>
                        {(state || sub) && <small>{state?.label ?? sub}</small>}
                    </div>
                </div>
            ))}
        </div>
    );
}

export default function StatusFlow({ services }) {
    const [route, setRoute] = useState('all');
    const [paused, setPaused] = useState(false);
    return (
        <section className="sx-flow" aria-label="Verbindungswege">
            <p className="sr-only">
                Website, Launcher und Client erreichen über das Routing die Anmeldung und das API-Gateway.
                Die Anmeldung führt zum Auth-Service. Das Gateway leitet Anfragen an den Auth-Service,
                die Kerndienste oder Realtime weiter. Über Redis gelangen Ereignisse der Kerndienste zu Realtime.
            </p>
            <div className="sx-flow-head">
                <h2><LuWorkflow aria-hidden /> Datenfluss</h2>
                <div className="sx-switch" role="group" aria-label="Verbindungsweg hervorheben">
                    {Object.entries(routes).map(([id, [label]]) => (
                        <button key={id} type="button" className="sx-btn sx-btn--ghost sx-btn--sm"
                            aria-pressed={route === id} onClick={() => setRoute(id)}>{label}</button>
                    ))}
                </div>
                <button className="sx-btn sx-btn--ghost sx-btn--sm sx-btn--icon sx-flow-pause" type="button"
                    aria-label={paused ? 'Animation fortsetzen' : 'Animation pausieren'}
                    title={paused ? 'Animation fortsetzen' : 'Animation pausieren'} onClick={() => setPaused(!paused)}>
                    {paused ? <LuPlay aria-hidden /> : <LuPause aria-hidden />}
                </button>
            </div>
            <Diagram services={services} route={route} paused={paused} />
            <p className="sx-flow-note" aria-live="polite"><LuInfo aria-hidden />{routes[route][1]}</p>
        </section>
    );
}
