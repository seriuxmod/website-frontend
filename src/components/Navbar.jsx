import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
    FaArrowRightFromBracket,
    FaBagShopping,
    FaBars,
    FaBell,
    FaChevronDown,
    FaCopy,
    FaRightToBracket,
    FaKey,
    FaShieldHalved,
    FaUser,
    FaUsers,
    FaXmark
} from 'react-icons/fa6';
import { FiArrowRight, FiLogIn, FiSearch, FiX } from 'react-icons/fi';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
    beginLogin,
    fetchAuthenticatedUser,
    getAuthenticatedUser,
    hasAnyPermission,
    hasPermission,
    hasStoredSession,
    isAdministrator,
    isForumAdministrator,
    isStoreAdministrator,
    isTeamAdministrator,
    isUserAdministrator,
    logout,
    refreshAuthenticatedSession
} from '../lib/auth';
import { communityLinks } from '../config/community';
import { adminGroupIsActive, adminItemIsActive, adminNavigationGroups } from '../config/adminNavigation';
import NavbarNotifications from './NavbarNotifications';
import NavbarSocial from './NavbarSocial.jsx';
import HubSearch from '../pages/home/HubSearch.jsx';
import PlayerSearch from './PlayerSearch';
import { publicProfilePath } from '../lib/profileRoutes';

const publicSections = [
    ['/', 'Startseite'],
    ['/client', 'Client'],
    ['/community/skins', 'Skins'],
    ['/community/servers', 'Server'],
    ['/store', 'Shop']
];

function SectionLinks({ mobile, onSelect }) {
    return publicSections.map(([path, label]) => (
        <NavLink
            key={path}
            to={path}
            end={path === '/'}
            onClick={onSelect}
            className={({ isActive }) =>
                mobile ? 'mobile-nav-item mobile-section-link' : isActive ? 'nav-item nav-item-active' : 'nav-item'
            }
        >
            {label}
        </NavLink>
    ));
}

function canSeeAdminItem(user, item) {
    if (item.permissionAlternatives?.length) {
        return item.permissionAlternatives.some((permissions) =>
            permissions.every((permission) => hasPermission(user, permission))
        );
    }
    return (
        (!item.permissions?.length || hasAnyPermission(user, ...item.permissions)) &&
        (!item.allPermissions?.length || item.allPermissions.every((permission) => hasPermission(user, permission)))
    );
}

function adminNavigationFor(user) {
    return adminNavigationGroups
        .filter((group) => {
            if (group.id === 'forum') return isForumAdministrator(user);
            if (group.id === 'commerce') return isStoreAdministrator(user);
            if (group.id === 'team') return isTeamAdministrator(user);
            if (group.id === 'moderation') return isUserAdministrator(user);
            if (group.id === 'management') return true;
            return true;
        })
        .map((group) => ({
            ...group,
            // Dashboard and system status are shared entry points for every
            // authenticated administrator. The status view itself still lets
            // the backend enforce status.admin for privileged operations.
            items: group.id === 'general' ? group.items : group.items.filter((item) => canSeeAdminItem(user, item))
        }))
        .filter((group) => group.items.length > 0);
}

export default function Navbar() {
    const [mobileOpen, setMobileOpen] = useState(false);
    const [communityOpen, setCommunityOpen] = useState(false);
    const [adminMenuOpen, setAdminMenuOpen] = useState(null);
    const [mobileAdminGroup, setMobileAdminGroup] = useState(null);
    const [profileOpen, setProfileOpen] = useState(false);
    const [user, setUser] = useState(() => getAuthenticatedUser());
    const [logoutPending, setLogoutPending] = useState(false);
    const [logoutNotice, setLogoutNotice] = useState('');
    const [unreadForumNotifications, setUnreadForumNotifications] = useState(0);
    const [profileContext, setProfileContext] = useState(null);
    const location = useLocation();
    const isHomepage = location.pathname === '/';
    const isAdminArea = location.pathname === '/admin' || location.pathname.startsWith('/admin/');
    const publicHeader = !isAdminArea;
    const overlaysArtwork = isHomepage || /^\/(?:client|clans|community|store)(?:\/|$)/i.test(location.pathname);
    const communityActive =
        location.pathname === '/community' ||
        communityLinks.some(({ to, slug }) => {
            const path = to || '/community/' + slug;
            return location.pathname === path || location.pathname.startsWith(path + '/');
        });
    const header = useRef(null);
    const searchDialog = useRef(null);
    const searchRef = useRef(null);
    const communityRef = useRef(null);
    const adminNavigationRef = useRef(null);
    const adminMenuCloseTimerRef = useRef(null);
    const profileRef = useRef(null);
    const logoutNoticeTimerRef = useRef(null);

    useEffect(() => {
        let active = true;
        setMobileOpen(false);
        setCommunityOpen(false);
        setAdminMenuOpen(null);
        setMobileAdminGroup(
            adminNavigationGroups.find((group) => adminGroupIsActive(location.pathname, group))?.id ?? null
        );
        setProfileOpen(false);
        const tokenUser = getAuthenticatedUser();
        if (tokenUser || !hasStoredSession()) setUser(tokenUser);
        fetchAuthenticatedUser().then((profile) => {
            if (active && (profile || !hasStoredSession())) setUser(profile);
        });
        return () => {
            active = false;
        };
    }, [location.pathname]);

    useEffect(() => {
        let active = true;
        const synchronizeSession = async () => {
            const profile = await refreshAuthenticatedSession();
            if (!active) return;
            if (profile || !hasStoredSession()) setUser(profile);
        };
        const synchronizeVisibleSession = () => {
            if (document.visibilityState === 'visible') void synchronizeSession();
        };

        const refreshTimer = window.setInterval(synchronizeVisibleSession, 60_000);
        document.addEventListener('visibilitychange', synchronizeVisibleSession);
        window.addEventListener('focus', synchronizeSession);
        window.addEventListener('online', synchronizeSession);
        return () => {
            active = false;
            window.clearInterval(refreshTimer);
            document.removeEventListener('visibilitychange', synchronizeVisibleSession);
            window.removeEventListener('focus', synchronizeSession);
            window.removeEventListener('online', synchronizeSession);
        };
    }, []);

    useEffect(() => {
        setProfileContext(null);
        const updateProfileContext = (event) => setProfileContext(event.detail);
        window.addEventListener('seriux-profile-context', updateProfileContext);
        return () => window.removeEventListener('seriux-profile-context', updateProfileContext);
    }, [location.pathname]);

    // A single composited layer follows scroll position, even on a direction change.
    // Avoid toggling React state and restarting a colour transition at a threshold.
    useLayoutEffect(() => {
        const node = header.current;
        if (!overlaysArtwork) return;
        let frame = 0;
        let previous = -1;
        const paint = () => {
            frame = 0;
            const opacity = Math.max(0, Math.min(1, window.scrollY / 110));
            if (previous !== opacity) node.style.setProperty('--nav-opacity', String(opacity));
            previous = opacity;
        };
        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(paint);
        };
        paint();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('scroll', onScroll);
            node.style.removeProperty('--nav-opacity');
        };
    }, [overlaysArtwork]);

    useEffect(() => {
        searchDialog.current?.close();
    }, [location.key]);

    const desktopMenu = publicHeader && user ? 'xl' : 'lg';
    const desktopGrid = desktopMenu === 'xl' ? 'xl:grid' : 'lg:grid';
    useEffect(() => {
        const desktop = window.matchMedia(desktopMenu === 'xl' ? '(min-width: 1280px)' : '(min-width: 1024px)');
        const close = () => {
            if (desktop.matches) setMobileOpen(false);
            else setCommunityOpen(false);
        };
        close();
        desktop.addEventListener('change', close);
        return () => desktop.removeEventListener('change', close);
    }, [desktopMenu]);

    const focusSearch = useCallback(() => {
        if (!publicHeader) {
            searchRef.current?.focus();
            return;
        }
        setMobileOpen(false);
        setCommunityOpen(false);
        setProfileOpen(false);
        if (!isHomepage) searchDialog.current?.showModal();
        const field = document.getElementById('hub-search-input');
        if (!field) return;
        field.focus({ preventScroll: true });
        field.select();
        if (isHomepage) requestAnimationFrame(() => field.scrollIntoView({ block: 'center' }));
    }, [isHomepage, publicHeader]);

    useEffect(() => {
        const onPointerDown = (event) => {
            if (!communityRef.current?.contains(event.target)) setCommunityOpen(false);
            if (!adminNavigationRef.current?.contains(event.target)) {
                window.clearTimeout(adminMenuCloseTimerRef.current);
                setAdminMenuOpen(null);
            }
            if (!profileRef.current?.contains(event.target)) setProfileOpen(false);
        };
        const onKeyDown = (event) => {
            if (document.querySelector('dialog[open]')) return;
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                focusSearch();
            }
            if (event.key === 'Escape') {
                if (communityRef.current?.contains(document.activeElement)) {
                    communityRef.current.querySelector('button')?.focus();
                }
                setCommunityOpen(false);
                window.clearTimeout(adminMenuCloseTimerRef.current);
                setAdminMenuOpen(null);
                setProfileOpen(false);
                setMobileOpen(false);
            }
        };
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
            window.clearTimeout(adminMenuCloseTimerRef.current);
        };
    }, [focusSearch]);

    useEffect(() => {
        document.body.style.overflow = mobileOpen ? 'hidden' : '';
        return () => {
            document.body.style.overflow = '';
        };
    }, [mobileOpen]);

    useEffect(() => {
        const onAuthChanged = (event) => {
            if (event.detail?.authenticated !== false) return;
            setUser(null);
            setUnreadForumNotifications(0);
            setProfileOpen(false);
            window.clearTimeout(adminMenuCloseTimerRef.current);
            setAdminMenuOpen(null);
            setMobileOpen(false);
            setLogoutNotice(
                event.detail.reason === 'session_expired'
                    ? 'Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.'
                    : event.detail.authServerSessionEnded
                      ? 'Du wurdest erfolgreich abgemeldet.'
                      : 'Du bist lokal abgemeldet. Die Authserver-Sitzung konnte nicht beendet werden.'
            );
            window.clearTimeout(logoutNoticeTimerRef.current);
            logoutNoticeTimerRef.current = window.setTimeout(() => setLogoutNotice(''), 5000);
        };
        window.addEventListener('seriux-auth-changed', onAuthChanged);
        return () => {
            window.removeEventListener('seriux-auth-changed', onAuthChanged);
            window.clearTimeout(logoutNoticeTimerRef.current);
        };
    }, []);

    const signOut = async () => {
        if (logoutPending) return;
        setProfileOpen(false);
        setLogoutPending(true);
        await logout();
        setLogoutPending(false);
    };

    const cancelAdminMenuClose = () => {
        window.clearTimeout(adminMenuCloseTimerRef.current);
        adminMenuCloseTimerRef.current = null;
    };

    const scheduleAdminMenuClose = () => {
        cancelAdminMenuClose();
        adminMenuCloseTimerRef.current = window.setTimeout(() => setAdminMenuOpen(null), 450);
    };

    const showAdminNavigation = isAdminArea && isAdministrator(user);
    const visibleAdminNavigationGroups = adminNavigationFor(user);

    return (
        <header
            ref={header}
            data-overlay={overlaysArtwork || undefined}
            data-profile={profileContext?.visible || undefined}
            data-account={publicHeader ? Boolean(user) : undefined}
            data-menu-open={publicHeader ? mobileOpen : undefined}
            className={`pointer-events-none fixed inset-x-0 top-0 z-50 px-3 sm:px-6 ${publicHeader ? 'site-header-home' : ''} ${profileContext?.visible ? 'pt-1 sm:pt-1' : 'pt-3 sm:pt-5'}`}
        >
            <nav
                className={`liquid-nav pointer-events-auto mx-auto flex h-[74px] max-w-[1500px] items-center gap-3 px-4 sm:px-5 ${publicHeader ? desktopGrid : ''} ${profileContext?.visible ? 'profile-nav-expanded' : ''}`}
                aria-label="Hauptnavigation"
            >
                <Link to="/" className="flex min-w-0 shrink-0 items-center" aria-label="SeriuxMod Startseite">
                    {publicHeader ? (
                        <span className="landing-wordmark">
                            <img src="/seriuxmod-wordmark.png" alt="SeriuxMod" />
                        </span>
                    ) : (
                        <img
                            className="h-11 w-[166px] object-contain object-left sm:w-[190px]"
                            src="/seriuxmod-wordmark.png"
                            alt="SeriuxMod"
                        />
                    )}
                </Link>

                {showAdminNavigation ? (
                    <div
                        ref={adminNavigationRef}
                        className="ml-auto hidden items-center gap-0.5 lg:flex"
                        onBlur={(event) => {
                            if (!event.currentTarget.contains(event.relatedTarget)) scheduleAdminMenuClose();
                        }}
                        onMouseEnter={cancelAdminMenuClose}
                        onMouseLeave={scheduleAdminMenuClose}
                    >
                        {visibleAdminNavigationGroups.map((group) => {
                            const GroupIcon = group.icon;
                            const active = adminGroupIsActive(location.pathname, group);
                            const expanded = adminMenuOpen === group.id;

                            return (
                                <div
                                    className="static"
                                    key={group.id}
                                    onMouseEnter={() => {
                                        cancelAdminMenuClose();
                                        setAdminMenuOpen(group.id);
                                    }}
                                >
                                    <button
                                        type="button"
                                        className={`nav-item flex items-center gap-2 px-3 ${active || expanded ? 'nav-item-active' : ''}`}
                                        aria-expanded={expanded}
                                        onClick={() =>
                                            setAdminMenuOpen((current) => (current === group.id ? null : group.id))
                                        }
                                        onFocus={() => setAdminMenuOpen(group.id)}
                                    >
                                        {group.label}
                                        <FaChevronDown
                                            className={`text-[9px] transition ${expanded ? 'rotate-180' : ''}`}
                                        />
                                    </button>

                                    {expanded && (
                                        <div
                                            className="absolute left-1/2 top-full w-[min(940px,calc(100vw-3rem))] -translate-x-1/2 pt-4"
                                            onMouseEnter={cancelAdminMenuClose}
                                            onMouseLeave={scheduleAdminMenuClose}
                                        >
                                            <div className="liquid-menu grid max-h-[min(640px,calc(100vh-120px))] overflow-hidden rounded-[24px] lg:grid-cols-[250px_minmax(0,1fr)]">
                                                <div className="flex flex-col bg-[linear-gradient(145deg,#f04400,#a92b00)] p-6 text-white">
                                                    <GroupIcon className="text-2xl" />
                                                    <p className="mt-7 text-[10px] font-black uppercase tracking-[.2em] text-white/60">
                                                        Teamportal
                                                    </p>
                                                    <h2 className="mt-2 font-display text-2xl font-bold">
                                                        {group.label}
                                                    </h2>
                                                    <p className="mt-3 text-xs leading-5 text-white/70">
                                                        {group.description}
                                                    </p>
                                                    <Link
                                                        className="mt-auto pt-8 text-xs font-extrabold text-white"
                                                        onClick={() => setAdminMenuOpen(null)}
                                                        to={group.items[0].to}
                                                    >
                                                        Bereich öffnen <span aria-hidden="true">→</span>
                                                    </Link>
                                                </div>

                                                <div className="overflow-y-auto p-5 sm:p-6">
                                                    <div className="flex items-center justify-between border-b border-white/[.06] pb-4">
                                                        <div>
                                                            <p className="eyebrow">{group.label}</p>
                                                            <b className="mt-1 block text-sm text-white">
                                                                Ziel auswählen
                                                            </b>
                                                        </div>
                                                        <span className="text-[10px] font-bold text-zinc-600">
                                                            {group.items.length} Bereiche
                                                        </span>
                                                    </div>
                                                    <div className="mt-3 grid gap-x-6 sm:grid-cols-2">
                                                        {group.items.map((item) => {
                                                            const ItemIcon = item.icon;
                                                            const itemActive = adminItemIsActive(
                                                                location.pathname,
                                                                item
                                                            );
                                                            return (
                                                                <Link
                                                                    className={`group flex gap-3 border-b border-white/[.045] py-4 transition ${
                                                                        itemActive
                                                                            ? 'text-orange-200'
                                                                            : 'text-zinc-300 hover:text-white'
                                                                    }`}
                                                                    key={item.to}
                                                                    onClick={() => setAdminMenuOpen(null)}
                                                                    to={item.to}
                                                                >
                                                                    <ItemIcon
                                                                        className={`mt-0.5 w-4 shrink-0 text-sm ${
                                                                            itemActive
                                                                                ? 'text-orange-300'
                                                                                : 'text-zinc-600 group-hover:text-orange-300'
                                                                        }`}
                                                                    />
                                                                    <span className="min-w-0">
                                                                        <b className="block text-sm">{item.label}</b>
                                                                        <small className="mt-1 block text-[10px] leading-4 text-zinc-600">
                                                                            {item.description}
                                                                        </small>
                                                                    </span>
                                                                </Link>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                ) : !isAdminArea ? (
                    <div
                        className={`ml-auto hidden items-center gap-1 ${publicHeader ? 'hub-menu-links' : ''} ${desktopMenu === 'xl' ? 'xl:flex' : 'lg:flex'}`}
                    >
                        <SectionLinks onSelect={() => setCommunityOpen(false)} />
                        <div
                            ref={communityRef}
                            className="nav-community relative flex items-center"
                            onBlur={(event) => {
                                if (!event.currentTarget.contains(event.relatedTarget)) setCommunityOpen(false);
                            }}
                        >
                            <Link
                                to="/community"
                                aria-current={location.pathname === '/community' ? 'page' : undefined}
                                className={`nav-item ${communityActive ? 'nav-item-active' : ''}`}
                                onClick={() => setCommunityOpen(false)}
                            >
                                Community
                            </Link>
                            <button
                                type="button"
                                className="nav-community-toggle"
                                aria-label="Community-Menü"
                                onClick={() => setCommunityOpen((current) => !current)}
                                aria-expanded={communityOpen}
                                aria-controls="public-community-menu"
                            >
                                <FaChevronDown
                                    className={`text-[10px] transition ${communityOpen ? 'rotate-180' : ''}`}
                                />
                            </button>
                            {communityOpen && (
                                <div
                                    id="public-community-menu"
                                    className="landing-public-menu liquid-menu absolute left-1/2 top-full mt-3 w-[570px] -translate-x-1/2 rounded-2xl p-3"
                                >
                                    <div className="px-3 pb-3 pt-1">
                                        <b className="block text-sm text-white">Community</b>
                                        <span className="mt-1 block text-[11px] text-zinc-500">
                                            Spieler verbinden & entdecken
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-1">
                                        {communityLinks.map((item) => {
                                            const Icon = item.icon;
                                            return (
                                                <Link
                                                    key={item.slug}
                                                    to={item.to || `/community/${item.slug}`}
                                                    className="community-dropdown-item"
                                                    onClick={() => setCommunityOpen(false)}
                                                >
                                                    <span className="community-nav-icon">
                                                        <Icon />
                                                    </span>
                                                    <span className="min-w-0">
                                                        <b className="block">{item.label}</b>
                                                        <small>{item.description}</small>
                                                    </span>
                                                </Link>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                ) : null}

                <div className={publicHeader ? 'hub-actions' : 'contents'}>
                    {publicHeader ? (
                        <button
                            className="sx-btn sx-btn--ghost hub-find"
                            type="button"
                            onClick={focusSearch}
                            aria-controls={isHomepage ? 'hub-search-input' : 'nav-search'}
                            aria-haspopup={isHomepage ? undefined : 'dialog'}
                            aria-label="Schnellsuche öffnen"
                            aria-keyshortcuts="Control+k Meta+k"
                            title="Suchen (Strg oder ⌘ + K)"
                        >
                            <FiSearch aria-hidden />
                            <span>Schnellsuche</span>
                            <kbd aria-hidden>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Strg K'}</kbd>
                        </button>
                    ) : (
                        <PlayerSearch
                            ref={searchRef}
                            className="ml-auto hidden min-w-0 flex-1 lg:block lg:max-w-[300px] xl:max-w-[390px]"
                        />
                    )}

                    <NavbarNotifications user={user} onUnreadChange={setUnreadForumNotifications} />

                    {user ? (
                        <div ref={profileRef} className="relative ml-1 hidden sm:block">
                            <button
                                type="button"
                                onClick={() => setProfileOpen((current) => !current)}
                                className="profile-trigger flex h-12 items-center gap-3 rounded-2xl px-2.5 pr-4"
                                aria-expanded={profileOpen}
                            >
                                <img
                                    className="h-8 w-8 rounded-lg bg-zinc-900 object-cover [image-rendering:pixelated]"
                                    src={user.avatarUrl}
                                    alt=""
                                />
                                <span className="max-w-32 truncate text-sm font-bold text-white">{user.username}</span>
                                <FaChevronDown
                                    className={`text-[10px] text-zinc-500 transition ${profileOpen ? 'rotate-180' : ''}`}
                                />
                            </button>
                            {profileOpen && (
                                <div className="landing-public-menu liquid-menu absolute right-0 top-full mt-3 w-56 rounded-2xl p-2">
                                    <Link to={publicProfilePath(user)} className="profile-menu-item">
                                        <FaUser /> Öffentliches Profil
                                    </Link>
                                    <Link to="/me" className="profile-menu-item">
                                        <FaUser /> Meine persönliche Ansicht
                                    </Link>
                                    <Link to="/forum/account" className="profile-menu-item">
                                        <FaBell />
                                        <span className="flex min-w-0 flex-1 items-center justify-between gap-3">
                                            Mein Forum
                                            {unreadForumNotifications > 0 && (
                                                <b className="grid min-w-5 place-items-center rounded-full bg-orange-500 px-1.5 py-0.5 text-[10px] text-white">
                                                    {unreadForumNotifications > 99 ? '99+' : unreadForumNotifications}
                                                </b>
                                            )}
                                        </span>
                                    </Link>
                                    <Link to="/store/account" className="profile-menu-item">
                                        <FaBagShopping /> Meine Käufe
                                    </Link>
                                    <NavbarSocial onSelect={() => setProfileOpen(false)} />
                                    <Link to="/friends" className="profile-menu-item">
                                        <FaUsers /> Freunde &amp; Partys
                                    </Link>
                                    <Link to="/me/settings/security" className="profile-menu-item">
                                        <FaKey /> Sicherheit
                                    </Link>
                                    {isAdministrator(user) && (
                                        <Link to="/admin" className="profile-menu-item">
                                            <FaShieldHalved /> Administration
                                        </Link>
                                    )}
                                    <button
                                        type="button"
                                        onClick={signOut}
                                        disabled={logoutPending}
                                        className="profile-menu-item w-full text-red-300 hover:text-red-200"
                                    >
                                        <FaArrowRightFromBracket /> {logoutPending ? 'Wird abgemeldet …' : 'Abmelden'}
                                    </button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => beginLogin()}
                            className={`login-button ml-1 ${publicHeader ? 'inline-flex' : 'hidden sm:inline-flex'}`}
                        >
                            {publicHeader ? (
                                <>
                                    <FiLogIn aria-hidden /> Anmelden
                                </>
                            ) : (
                                <>
                                    <FaRightToBracket className="text-base" /> Login
                                </>
                            )}
                        </button>
                    )}
                </div>

                <button
                    type="button"
                    className={`landing-menu-toggle grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[.05] text-lg text-white ${desktopMenu === 'xl' ? 'xl:hidden' : 'lg:hidden'}`}
                    onClick={() => setMobileOpen((current) => !current)}
                    aria-expanded={mobileOpen}
                    aria-controls="main-mobile-menu"
                    aria-label={mobileOpen ? 'Menü schließen' : 'Menü öffnen'}
                >
                    {mobileOpen ? <FaXmark /> : <FaBars />}
                </button>
            </nav>

            {logoutNotice && (
                <div
                    className="pointer-events-auto fixed left-1/2 top-28 -translate-x-1/2 rounded-2xl border border-emerald-400/20 bg-[#101713]/95 px-5 py-3 text-sm font-bold text-emerald-200 shadow-2xl backdrop-blur-xl"
                    role="status"
                    aria-live="polite"
                >
                    {logoutNotice}
                </div>
            )}

            {profileContext?.visible && (
                <div className="profile-context-bar pointer-events-auto mx-auto max-w-[1500px]">
                    <div className="flex min-w-0 items-center gap-3">
                        <img
                            className="h-9 w-9 rounded-lg bg-black/30 [image-rendering:pixelated]"
                            src={profileContext.avatarUrl}
                            alt=""
                        />
                        <b className="truncate font-display text-base text-white">{profileContext.username}</b>
                        <button
                            type="button"
                            className="profile-context-uuid hidden sm:inline-flex"
                            onClick={() => navigator.clipboard.writeText(profileContext.playerId)}
                            title="UUID kopieren"
                        >
                            <span>{profileContext.playerId}</span>
                            <FaCopy />
                        </button>
                    </div>
                    <span className="profile-context-rank">{profileContext.rank}</span>
                </div>
            )}

            <div
                className={`landing-mobile-backdrop pointer-events-auto fixed inset-0 z-[-1] overflow-y-auto bg-[#06070a]/75 px-3 pb-6 pt-[98px] backdrop-blur-xl transition duration-300 ${desktopMenu === 'xl' ? 'xl:hidden' : 'lg:hidden'} ${mobileOpen ? 'visible opacity-100' : 'invisible opacity-0'}`}
                id="main-mobile-menu"
                inert={!mobileOpen ? true : undefined}
                onClick={() => setMobileOpen(false)}
            >
                <div
                    className={`landing-mobile-menu liquid-menu mx-auto max-w-lg rounded-[26px] p-3 transition duration-300 ${mobileOpen ? 'translate-y-0 scale-100' : '-translate-y-3 scale-95'}`}
                    onClick={(event) => event.stopPropagation()}
                >
                    {!publicHeader && <PlayerSearch mobile className="mb-3" />}
                    <div className="grid gap-1">
                        {showAdminNavigation ? (
                            <>
                                <p className="px-4 pb-2 pt-1 text-[10px] font-extrabold uppercase tracking-[.2em] text-orange-400">
                                    Administration
                                </p>
                                {visibleAdminNavigationGroups.map((group) => {
                                    const GroupIcon = group.icon;
                                    const expanded = mobileAdminGroup === group.id;
                                    const active = adminGroupIsActive(location.pathname, group);
                                    return (
                                        <section
                                            className="border-t border-white/[.055] py-1 first:border-t-0"
                                            key={group.id}
                                        >
                                            <button
                                                className={`mobile-nav-item flex w-full items-center gap-3 text-left ${active ? 'text-orange-200' : ''}`}
                                                type="button"
                                                aria-expanded={expanded}
                                                onClick={() =>
                                                    setMobileAdminGroup((current) =>
                                                        current === group.id ? null : group.id
                                                    )
                                                }
                                            >
                                                <GroupIcon className="w-4 text-xs" />
                                                <b className="flex-1 text-sm">{group.label}</b>
                                                <FaChevronDown
                                                    className={`text-[9px] transition ${expanded ? 'rotate-180' : ''}`}
                                                />
                                            </button>
                                            {expanded && (
                                                <div className="pb-2 pl-7">
                                                    {group.items.map((item) => {
                                                        const ItemIcon = item.icon;
                                                        const itemActive = adminItemIsActive(location.pathname, item);
                                                        return (
                                                            <Link
                                                                className={`mobile-nav-item flex items-center gap-3 border-l-2 py-2.5 ${
                                                                    itemActive
                                                                        ? 'border-orange-400 text-orange-100'
                                                                        : 'border-transparent'
                                                                }`}
                                                                key={item.to}
                                                                to={item.to}
                                                            >
                                                                <ItemIcon className="w-4 text-xs text-zinc-600" />
                                                                {item.label}
                                                            </Link>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </section>
                                    );
                                })}
                            </>
                        ) : !isAdminArea ? (
                            <>
                                <SectionLinks mobile onSelect={() => setMobileOpen(false)} />
                                <NavLink
                                    to="/community"
                                    className="mobile-community-heading"
                                    onClick={() => setMobileOpen(false)}
                                >
                                    Community <FiArrowRight aria-hidden />
                                </NavLink>
                                {communityLinks.map((item) => {
                                    const Icon = item.icon;
                                    return (
                                        <Link
                                            className="mobile-nav-item flex items-center gap-3"
                                            onClick={() => setMobileOpen(false)}
                                            to={item.to || `/community/${item.slug}`}
                                            key={item.slug}
                                        >
                                            <span className="community-nav-icon">
                                                <Icon />
                                            </span>
                                            <span>
                                                <b className="block text-sm">{item.label}</b>
                                                <small
                                                    className={
                                                        publicHeader
                                                            ? 'block'
                                                            : 'block text-[10px] font-normal text-zinc-600'
                                                    }
                                                >
                                                    {item.description}
                                                </small>
                                            </span>
                                        </Link>
                                    );
                                })}
                            </>
                        ) : null}
                    </div>
                    {user ? (
                        <div className="mt-3 border-t border-white/[.07] pt-3">
                            <div className="mb-2 flex items-center gap-3 px-3 py-2">
                                <img
                                    className="h-9 w-9 rounded-lg [image-rendering:pixelated]"
                                    src={user.avatarUrl}
                                    alt=""
                                />
                                <b>{user.username}</b>
                            </div>
                            <Link className="mobile-nav-item" to={publicProfilePath(user)}>
                                Öffentliches Profil
                            </Link>
                            <Link className="mobile-nav-item" to="/me">
                                Meine persönliche Ansicht
                            </Link>
                            <Link className="mobile-nav-item flex items-center justify-between" to="/forum/account">
                                Mein Forum
                                {unreadForumNotifications > 0 && (
                                    <b className="rounded-full bg-orange-500 px-2 py-0.5 text-xs text-white">
                                        {unreadForumNotifications}
                                    </b>
                                )}
                            </Link>
                            <Link className="mobile-nav-item" to="/store/account">
                                Meine Käufe
                            </Link>
                            <NavbarSocial mobile onSelect={() => setMobileOpen(false)} />
                            <Link className="mobile-nav-item" to="/friends">
                                Freunde &amp; Partys
                            </Link>
                            <Link className="mobile-nav-item" to="/me/settings/security">
                                Sicherheit
                            </Link>
                            {isAdministrator(user) && (
                                <Link className="mobile-nav-item" to="/admin">
                                    Administration
                                </Link>
                            )}
                            <button
                                type="button"
                                onClick={signOut}
                                disabled={logoutPending}
                                className="mobile-nav-item w-full text-left text-red-300"
                            >
                                {logoutPending ? 'Wird abgemeldet …' : 'Abmelden'}
                            </button>
                        </div>
                    ) : !publicHeader ? (
                        <button type="button" onClick={() => beginLogin()} className="login-button mt-3 flex w-full">
                            <FaRightToBracket /> Login
                        </button>
                    ) : null}
                </div>
            </div>
            {publicHeader && !isHomepage && (
                <dialog
                    ref={searchDialog}
                    id="nav-search"
                    className="hub-search-dialog pointer-events-auto"
                    aria-label="Spieler, Skins oder Server suchen"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) searchDialog.current.close();
                    }}
                >
                    <div className="hub-search-panel">
                        <HubSearch key={location.key} />
                        <button
                            type="button"
                            className="sx-btn sx-btn--ghost sx-btn--icon"
                            aria-label="Suche schließen"
                            onClick={() => searchDialog.current.close()}
                        >
                            <FiX aria-hidden />
                        </button>
                    </div>
                </dialog>
            )}
        </header>
    );
}
