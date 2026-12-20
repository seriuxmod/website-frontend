import { useEffect } from 'react';

export default function usePageTitle(title) {
    useEffect(() => {
        if (!title) return;
        const previous = document.title;
        document.title = title;
        return () => {
            if (document.title === title) document.title = previous;
        };
    }, [title]);
}
