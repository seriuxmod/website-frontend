import { FiHeart } from 'react-icons/fi';

export default function SaveProduct({ product, saved }) {
    const active = saved.has(product.id);
    const label = active ? 'Von Merkliste entfernen' : 'Auf diesem Gerät merken';
    return (
        <button
            type="button"
            className="sx-btn sx-btn--secondary sx-btn--icon sx-btn--sm"
            aria-label={label + ' · ' + product.name}
            aria-pressed={active}
            title={label}
            disabled={!saved.available}
            onClick={() => saved.toggle(product.id)}
        >
            <FiHeart aria-hidden fill={active ? '#ff883e' : 'none'} color={active ? '#ff883e' : undefined} />
        </button>
    );
}
