import { FaClock, FaHeartCrack, FaPause, FaScrewdriverWrench, FaSeedling, FaTriangleExclamation } from 'react-icons/fa6';
import { latency, monitorKey, responseTime, serviceState } from './statusModel.js';
import './serviceCards.css';

function serviceIcon(state, tone) {
    if (tone === 'emerald') return FaSeedling;
    if (tone === 'orange') return FaTriangleExclamation;
    if (tone === 'red') return FaHeartCrack;
    if (state === 'MAINTENANCE') return FaScrewdriverWrench;
    if (state === 'PAUSED') return FaPause;
    return FaClock;
}

function ServiceCard({ service, showRegion }) {
    const { label, tone } = serviceState(service);
    const Icon = serviceIcon(service.state, tone);
    return (
        <li className="sx-service-card" data-tone={tone}>
            <h3>
                {service.displayName || service.monitorId}
                {showRegion && <small>{service.regionId}</small>}
            </h3>
            <span className="sx-service-orb" aria-hidden="true"><Icon /></span>
            <div className="sx-service-reading">
                <strong>{label}</strong>
                <span><span className="sr-only">Ping </span>{latency(responseTime(service))}</span>
            </div>
        </li>
    );
}

export default function ServiceCards({ services }) {
    if (!services.length) return null;
    const showRegion = new Set(services.map(service => service.regionId)).size > 1;
    return (
        <section className="sx-service-cards" aria-labelledby="sx-service-cards-title">
            <h2 id="sx-service-cards-title">Auf einen Blick</h2>
            <ul>
                {services.map(service => (
                    <ServiceCard key={monitorKey(service)} service={service} showRegion={showRegion} />
                ))}
            </ul>
        </section>
    );
}
