import LibraryBackdrop from './LibraryBackdrop.jsx';

export default function PageHero({ eyebrow, title, description, illustration, children }) {
    return (
        <header className={illustration ? 'library-hero page-hero page-hero--illustrated' : 'library-hero page-hero'}>
            <LibraryBackdrop />
            <div className="page-hero__inner">
                <div className="page-hero__copy">
                    {eyebrow && <div className="page-hero__eyebrow">{eyebrow}</div>}
                    <h1>{title}</h1>
                    {description && <p className="page-hero__description">{description}</p>}
                    {children && <div className="page-hero__actions">{children}</div>}
                </div>
                {illustration && (
                    <div
                        className={`page-hero__illustration page-hero__illustration--${illustration}`}
                        aria-hidden="true"
                    />
                )}
            </div>
        </header>
    );
}
