import { useEffect, useRef, useState } from 'react';
import { LuArrowLeftRight, LuGlobe2, LuInfo, LuNetwork, LuPause, LuPlay, LuWorkflow } from 'react-icons/lu';
import { SiMongodb, SiRedis } from 'react-icons/si';
import { coreServices } from '../../pages/status/serviceNodes.js';
import { monitorStatus } from '../../pages/status/statusModel.js';
import '../status/statusControls.css';
import './statusFlow.css';

const routes = { all: 'Alle Wege', eu: 'EU-Gateway', us: 'US-Gateway' };
const gateways = [
    { id: 'eu', name: 'EU-API-Gateway', icon: LuArrowLeftRight, color: '#78baff' },
    { id: 'us', name: 'US-API-Gateway', icon: LuArrowLeftRight, color: '#b59aff' }
];
const stores = [
    { id: 'mongo', name: 'MongoDB', icon: SiMongodb, color: '#63d78c' },
    { id: 'test-redis', name: 'Redis', icon: SiRedis, color: '#ff756b', monitored: true }
];

// Join shared paths once on each side of the service column. The seven services
// are parallel branches, including in the stacked layout on small screens.
function chart(width) {
    const vertical = width > 0 && width < 780;
    const size = vertical ? 48 : width < 980 ? 60 : 72;
    const r = size / 2;
    const serviceWidth = vertical ? Math.min(width - 76, 310) : Math.min(258, Math.max(212, width * .23));
    const cx = width / 2;
    const sx = vertical ? cx : width * .645;
    const left = sx - serviceWidth / 2;
    const right = sx + serviceWidth / 2;
    const middle = 260;
    const locations = (x, y) => [0, 1].map(i => vertical
        ? { x: cx + (i ? 1 : -1) * Math.min(125, width / 4), y }
        : { x: x * width, y: middle + (i ? 111 : -111) });
    const internet = { id: 'internet', name: 'Internet-Anfragen', icon: LuGlobe2, color: '#64cfff',
        x: vertical ? cx : width * .075, y: vertical ? 30 : middle };
    const balancer = { id: 'lb', name: 'Loadbalancer', icon: LuNetwork, color: '#ff995b',
        x: vertical ? cx : width * .215, y: vertical ? 132 : middle };
    const api = locations(.37, 245).map((pos, i) => ({ ...gateways[i], ...pos }));
    const db = locations(.926, 838).map((pos, i) => ({ ...stores[i], ...pos }));
    const services = coreServices.map((node, i) => ({ ...node, core: true, x: sx, y: vertical ? 363 + 60 * i : 56 + 68 * i }));
    const edges = [];
    function line(start, end, options = {}) {
        const [x, y] = start;
        const [tx, ty] = end;
        // Leave the last stretch straight so the arrow sits on the path even on tight bends.
        const tip = options.arrow ? 14 : 0;
        const dx = (tx - x - tip) * .55;
        const dy = (ty - y - tip) * .55;
        const path = options.down
            ? `M${x} ${y} C${x} ${y + dy} ${tx} ${ty - tip - dy} ${tx} ${ty - tip} V${ty}`
            : `M${x} ${y} C${x + dx} ${y} ${tx - tip - dx} ${ty} ${tx - tip} ${ty} H${tx}`;
        edges.push({ start, end, path, ...options });
    }
    const input = node => vertical ? [node.x, node.y - r] : [node.x - r, node.y];
    const output = node => vertical ? [node.x, node.y + r + 32] : [node.x + r, node.y];
    const entry = vertical ? [left - 26, 327] : [api[0].x + r + (left - api[0].x - r) * .38, middle];
    const exit = vertical ? [right + 26, 770] : [right + (db[0].x - r - right) * .62, middle];

    line(output(internet), input(balancer), { down: vertical, arrow: true });
    for (const gateway of api) {
        const branch = { via: gateway.id, color: gateway.color };
        line(output(balancer), input(gateway), { ...branch, down: vertical, arrow: true });
        line(output(gateway), entry, { ...branch, down: vertical });
    }
    if (vertical) {
        line(entry, [entry[0], services.at(-1).y], { down: true });
        line([exit[0], services[0].y], exit, { down: true });
    }
    for (const service of services) {
        const branch = { target: service.id };
        line(vertical ? [entry[0], service.y] : entry, [left, service.y], { ...branch, arrow: true });
        line([right, service.y], vertical ? [exit[0], service.y] : exit, branch);
    }
    for (const store of db) line(exit, input(store), { down: vertical, arrow: true, target: store.id });

    return { vertical, size, serviceWidth, edges, nodes: [internet, balancer, ...api, ...services, ...db] };
}

function Diagram({ services, route, paused }) {
    const host = useRef(null);
    const [width, setWidth] = useState(0);
    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(host.current);
        return () => observer.disconnect();
    }, []);
    const { vertical, size, serviceWidth, edges, nodes } = chart(width);
    const states = new Map(nodes.filter(node => node.core || node.monitored)
        .map(node => [node.id, monitorStatus(services, node.id)]));
    const muted = id => route !== 'all' && gateways.some(gateway => gateway.id === id) && route !== id;
    return (
        <div ref={host} className="sx-flow-map" data-vertical={vertical} data-paused={paused}
            style={{ '--node-size': size + 'px', '--service-width': serviceWidth + 'px' }}>
            {width > 0 && <svg aria-hidden="true" width="100%" height="100%">
                {edges.map(({ start, end, path, down, arrow, color, via, target }, i) => (
                    <g key={i} className="sx-flow-edge" data-muted={muted(via)} data-tone={states.get(target)?.tone}
                        data-highlight={route === via} style={{ '--edge': color }}>
                        <path className="sx-flow-track" d={path} />
                        <path className="sx-flow-travel" d={path} pathLength="100" style={{ animationDelay: -i * .37 + 's' }} />
                        <circle cx={start[0]} cy={start[1]} r="3.3" />
                        <circle cx={end[0]} cy={end[1]} r="3.3" />
                        {arrow && <path className="sx-flow-arrow" d="M-14 -3 L-7 0 L-14 3 Z"
                            transform={`translate(${end}) rotate(${down ? 90 : 0})`} />}
                    </g>
                ))}
            </svg>}
            {nodes.map(({ id, x, y, color, name, core, icon: Icon }) => {
                const state = states.get(id);
                return (
                    <div className={core ? 'sx-flow-node sx-flow-service' : 'sx-flow-node'}
                        key={id} data-muted={muted(id)} data-tone={state?.tone}
                        style={{ left: x, top: y, '--node-color': color }}>
                        <div className="sx-flow-tile"><Icon aria-hidden /></div>
                        <div className="sx-flow-label">
                            <b>{name}</b>
                            {state && <small><i aria-hidden />{state.label}</small>}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

export default function StatusFlow({ services }) {
    const [route, setRoute] = useState('all');
    const [paused, setPaused] = useState(false);
    return (
        <section className="sx-flow" aria-label="Verbindungswege">
            <p className="sr-only">
                Internet-Anfragen gelangen über den Loadbalancer zum EU- oder US-API-Gateway.
                Beide Gateways erreichen alle sieben Kerndienste. Jeder Dienst ist im Plan mit MongoDB und Redis verbunden.
            </p>
            <div className="sx-flow-head">
                <h2><LuWorkflow aria-hidden /> Geplanter Datenfluss</h2>
                <div className="sx-switch" role="group" aria-label="Verbindungsweg hervorheben">
                    {Object.entries(routes).map(([id, label]) => (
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
            <p className="sx-flow-note"><LuInfo aria-hidden />Die Gateway-Auswahl hebt einen Weg hervor. Die Statuspunkte fassen die Messungen aller Regionen zusammen.</p>
        </section>
    );
}
