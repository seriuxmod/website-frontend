import PageHero from '../../components/PageHero.jsx';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowUpRight } from 'react-icons/fi';
import { communityLinks } from '../../config/community';
import usePageTitle from '../../hooks/usePageTitle.js';
import useScrollReveal from '../../hooks/useScrollReveal.js';
import CommunityUpdates from '../home/CommunityUpdates.jsx';
import './community-home.css';

export default function CommunityHome() {
    const main = useRef(null);
    useScrollReveal(main);
    usePageTitle('Community · SeriuxMod');
    return (
        <main className="home-landing hub sx-community" ref={main}>
            <PageHero
                title={
                    <>
                        SeriuxMod <span>Community</span>
                    </>
                }
                description="Finde deinen Clan, lies Neuigkeiten vom Team und teile deine Ideen für SeriuxMod."
            />
            <div className="hub-wrap">
                <nav aria-label="Community entdecken" className="community-directory">
                    {communityLinks.map(({ slug, to, label, icon: Icon, description }) => (
                        <Link to={to || '/community/' + slug} key={slug}>
                            <Icon aria-hidden />
                            <div>
                                <h2>{label}</h2>
                                <p>{description}</p>
                            </div>
                            <FiArrowUpRight aria-hidden />
                        </Link>
                    ))}
                </nav>
                <CommunityUpdates />
            </div>
        </main>
    );
}
