import { useEffect, useRef, useState } from 'react';
import './library-backdrop.css';

export default function LibraryBackdrop({ intro = false }) {
    const artwork = useRef(null);
    const [painted, setPainted] = useState(!intro);

    useEffect(() => {
        if (!intro) return;
        let active = true;
        const image = artwork.current;
        // Only the homepage intro waits for the image to decode.
        image
            .decode()
            .catch(() => {})
            .then(() => {
                if (!active) return;
                if (image.naturalWidth) setPainted(true);
                window.dispatchEvent(new Event('seriux-home-ready'));
            });
        return () => {
            active = false;
        };
    }, [intro]);

    return (
        <div className="hub-art" aria-hidden="true">
            <img
                ref={artwork}
                src="/hub/library.webp"
                alt=""
                width="1920"
                height="1080"
                fetchPriority="high"
                data-painted={painted}
            />
            <div className="hub-sparks">
                {Array.from({ length: 10 }, (_, i) => (
                    <i key={i} style={{ '--i': i }} />
                ))}
            </div>
        </div>
    );
}
