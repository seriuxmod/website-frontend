import { useEffect } from 'react';

let consumers = 0;

/**
 * Reveals every `[data-reveal]` element below `rootRef` once it scrolls into view.
 * Optional `data-reveal-delay` (ms) staggers neighbours. Elements are only hidden
 * after observation is set up, so content never stays invisible without JS support.
 */
export default function useScrollReveal(rootRef) {
    useEffect(() => {
        const root = rootRef.current;
        if (!root || typeof IntersectionObserver === 'undefined') return undefined;

        const elements = [...root.querySelectorAll('[data-reveal]')];
        for (const element of elements) {
            const delay = Number(element.dataset.revealDelay);
            if (Number.isFinite(delay) && delay > 0) element.style.setProperty('--reveal-delay', `${delay}ms`);
        }

        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (!entry.isIntersecting) continue;
                    entry.target.classList.add('is-revealed');
                    observer.unobserve(entry.target);
                }
            },
            { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }
        );
        elements.forEach((element) => observer.observe(element));

        consumers += 1;
        document.documentElement.dataset.revealReady = '';
        return () => {
            observer.disconnect();
            consumers -= 1;
            if (consumers === 0) delete document.documentElement.dataset.revealReady;
        };
    }, [rootRef]);
}
