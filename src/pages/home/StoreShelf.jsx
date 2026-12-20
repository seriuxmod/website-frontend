import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiShoppingBag } from 'react-icons/fi';
import { formatStorePrice, storeApi } from '../../lib/storeApi.js';
import SaveProduct from '../../components/SaveProduct.jsx';
import useSavedProducts from '../../hooks/useSavedProducts.js';

export default function StoreShelf() {
    const saved = useSavedProducts();
    const [items, setItems] = useState(null);
    const [retry, setRetry] = useState(0);
    useEffect(() => {
        let current = true;
        setItems(null);
        storeApi
            .products()
            .then(({ products }) => {
                if (current) setItems(products.filter((item) => !item.disabled && !item.hidden).slice(0, 3));
            })
            .catch(() => {
                if (current) setItems(false);
            });
        return () => {
            current = false;
        };
    }, [retry]);

    return (
        <section className="hub-section hub-store" aria-labelledby="hub-store-title" data-reveal>
            <div className="hub-heading">
                <h2 id="hub-store-title">
                    <FiShoppingBag aria-hidden />
                    Im Shop
                </h2>
                <Link to="/store" className="hub-link">
                    Alle Produkte <FiArrowRight />
                </Link>
            </div>
            {items === null && <p role="status">Produkte werden geladen …</p>}
            {items === false && (
                <p role="alert">
                    Der Katalog ist gerade nicht erreichbar.{' '}
                    <button
                        className="sx-btn sx-btn--secondary sx-btn--sm"
                        type="button"
                        onClick={() => setRetry(retry + 1)}
                    >
                        Erneut versuchen
                    </button>
                </p>
            )}
            {items?.length === 0 && <p>Der Katalog enthält noch keine Produkte.</p>}
            {items && items.length > 0 && (
                <>
                    <ul className="hub-tiles">
                        {items.map((product) => (
                            <li key={product.id}>
                                <Link to={'/store?q=' + encodeURIComponent(product.name)}>
                                    {product.imageUrl && (
                                        <img loading="lazy" decoding="async" alt="" src={product.imageUrl} />
                                    )}
                                    <strong>{product.name}</strong>
                                    <span>{formatStorePrice(product.priceCents, product.currency)}</span>
                                </Link>
                                <SaveProduct saved={saved} product={product} />
                            </li>
                        ))}
                    </ul>
                    <p className="hub-footnote" role="status">
                        {saved.available
                            ? 'Mit dem Herz speicherst du Produkte auf deiner Merkliste in diesem Browser.'
                            : 'Die Merkliste ist in diesem Browser nicht verfügbar.'}
                    </p>
                </>
            )}
        </section>
    );
}
