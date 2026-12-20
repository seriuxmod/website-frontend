import PageHero from '../../components/PageHero.jsx';
import { FaArrowRight, FaCheck } from 'react-icons/fa6';
import { Link, Navigate, useParams } from 'react-router-dom';
import { communityPageBySlug } from '../../config/community';

export default function CommunityPage() {
    const { page } = useParams();
    const entry = communityPageBySlug[page];
    if (!entry) return <Navigate to="/" replace />;

    const Icon = entry.icon;
    const cta = entry.cta ?? { label: 'Community-Forum öffnen', to: '/forum' };
    const ctaClass = 'sx-btn sx-btn--primary';
    return (
        <main className="min-h-[80vh] pb-24 text-white">
            <PageHero
                eyebrow={
                    <>
                        <Icon aria-hidden /> {entry.eyebrow}
                    </>
                }
                title={entry.title}
                description={entry.copy}
            >
                {cta.external ? (
                    <a className={ctaClass} href={cta.to} target="_blank" rel="noreferrer">
                        {cta.label} <FaArrowRight />
                    </a>
                ) : (
                    <Link className={ctaClass} to={cta.to}>
                        {cta.label} <FaArrowRight />
                    </Link>
                )}
            </PageHero>
            <section className="mx-auto mt-5 grid w-[90%] max-w-7xl gap-4 md:grid-cols-3">
                {entry.features.map((feature, index) => (
                    <article className="liquid-panel rounded-3xl p-6 sm:p-8" key={feature}>
                        <span className="grid h-9 w-9 place-items-center rounded-xl bg-orange-500/10 text-xs text-orange-300">
                            <FaCheck />
                        </span>
                        <p className="mt-8 text-[10px] font-extrabold tracking-[.18em] text-zinc-700">0{index + 1}</p>
                        <h2 className="mt-2 font-display text-xl font-bold">{feature}</h2>
                    </article>
                ))}
            </section>
        </main>
    );
}
