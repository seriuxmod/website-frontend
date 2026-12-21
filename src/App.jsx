import { lazy, Suspense, useEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import LibraryBackdrop from './components/LibraryBackdrop.jsx';
import Footer from './components/Footer';
import ScrollToTopButton from './components/ScrollToTopButton';
import useScrollToTop from './hooks/useScrollToTop';

import Home from './pages/home/Home';
import Client from './pages/client/Client';

import Disclosure from './pages/legal/Disclosure';
import Privacy from './pages/legal/Privacy';
import Terms from './pages/legal/Terms';
import AuthCallback from './pages/platform/AuthCallback';
import Profile from './pages/platform/Profile';
import PersonalProfile from './pages/platform/PersonalProfile';
import PublicPlayerProfile from './pages/platform/PublicPlayerProfile';
import ForumIndex from './pages/forum/ForumIndex';
import ForumBoard from './pages/forum/ForumBoard';
import ForumTopic from './pages/forum/ForumTopic';
import ForumAccount from './pages/forum/ForumAccount';
import LegacyForumProfileRedirect from './pages/forum/LegacyForumProfileRedirect';
import CommunityPage from './pages/community/CommunityPage';
import CommunityHome from './pages/community/CommunityHome';
import CommunityBlog from './pages/community/CommunityBlog';
import CommunityFeedback from './pages/community/CommunityFeedback';
import StoreIndex from './pages/store/StoreIndex';
import StoreCheckout from './pages/store/StoreCheckout';
import StoreAccount from './pages/store/StoreAccount';
import Security from './pages/platform/Security';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminLayout from './components/admin/AdminLayout';
import { AdminPendingState } from './components/admin/AdminUi.jsx';
import VerifyEmail from './pages/platform/VerifyEmail';
import ResetPassword from './pages/platform/ResetPassword';
import ForgotPassword from './pages/platform/ForgotPassword';
import SystemStatus from './pages/status/SystemStatus';
import SocialHub from './pages/social/SocialWorkspace';
import { getSessionGeneration } from './lib/auth.js';

const AdminCommerceView = lazy(() => import('./components/admin/commerce/AdminCommerceView'));
const AdminForumView = lazy(() => import('./components/admin/forum/AdminForumView'));
const AdminSystemStatusView = lazy(() => import('./components/admin/AdminSystemStatusView'));
const AdminTeamView = lazy(() => import('./components/admin/team/AdminTeamView'));
const AdminManagementView = lazy(() => import('./components/admin/management/AdminManagementView'));
const AdminSocialView = lazy(() => import('./components/admin/management/AdminSocialView'));
const UserAdministrationView = lazy(() => import('./components/admin/management/UserAdministrationView'));
const SkinCatalog = lazy(() => import('./pages/community/SkinCatalog.jsx'));
const SkinCatalogAdminView = lazy(() => import('./components/admin/management/SkinCatalogAdminView.jsx'));
const PublicServers = lazy(() => import('./pages/community/PublicServers.jsx'));

export default function App() {
    useScrollToTop();
    const isHomepage = useLocation().pathname === '/';
    useEffect(() => {
        if (!isHomepage) window.dispatchEvent(new Event('seriux-entry-cancel'));
    }, [isHomepage]);
    const [session, setSession] = useState(getSessionGeneration);
    useEffect(() => {
        const changed = () => setSession(getSessionGeneration());
        window.addEventListener('seriux-auth-changed', changed);
        return () => window.removeEventListener('seriux-auth-changed', changed);
    }, []);
    return (
        <div className={`app-shell min-h-screen ${isHomepage ? 'app-shell-home' : ''}`}>
            <Navbar key={`navbar-${session}`} />
            <Routes key={`routes-${session}`}>
                <Route path="/" element={<Home />} exact />
                <Route path="/client" element={<Client />} />
                <Route path="/disclosure" element={<Disclosure />} exact />
                <Route path="/privacy" element={<Privacy />} exact />
                <Route path="/terms" element={<Terms />} exact />
                <Route path="/social" element={<Navigate to="/clans" replace />} />
                <Route path="/clans" element={<SocialHub initialTab="clans" />} />
                <Route path="/friends" element={<SocialHub initialTab="friends" />} />
                <Route path="/party" element={<SocialHub initialTab="party" />} />
                <Route path="/chat" element={<SocialHub initialTab="chat" />} />
                <Route path="/notifications" element={<SocialHub initialTab="notifications" />} />
                <Route path="/forum" element={<ForumIndex />} />
                <Route path="/forum/:forumId" element={<ForumBoard />} />
                <Route path="/forum/topic/:topicId" element={<ForumTopic />} />
                <Route path="/forum/account" element={<ForumAccount />} />
                <Route path="/forum/user/:userId" element={<LegacyForumProfileRedirect />} />
                <Route path="/store" element={<StoreIndex />} />
                <Route
                    path="/community/skins"
                    element={
                        <Suspense
                            fallback={
                                <main className="library-detail min-h-screen px-5 pb-24 pt-36">
                                    <LibraryBackdrop />
                                    <AdminPendingState title="Skin-Bibliothek wird geöffnet" />
                                </main>
                            }
                        >
                            <SkinCatalog />
                        </Suspense>
                    }
                />
                <Route path="/skins" element={<Navigate to="/community/skins" replace />} />
                <Route
                    path="/community/servers"
                    element={
                        <Suspense
                            fallback={
                                <main className="library-detail min-h-screen px-5 pb-24 pt-36">
                                    <LibraryBackdrop />
                                    <AdminPendingState title="Serververzeichnis wird geöffnet" />
                                </main>
                            }
                        >
                            <PublicServers />
                        </Suspense>
                    }
                />
                <Route path="/store/checkout" element={<StoreCheckout />} />
                <Route path="/store/account" element={<StoreAccount />} />
                <Route path="/admin" element={<AdminLayout />}>
                    <Route index element={<AdminDashboard />} />
                    <Route path="system-status" element={<AdminSystemStatusView />} />
                    <Route path="team" element={<AdminTeamView module="team" />} />
                    <Route path="team/calendar" element={<AdminTeamView module="team-calendar" />} />
                    <Route path="team/activity" element={<AdminTeamView module="team-activity" />} />
                    <Route path="team/todos" element={<AdminTeamView module="team-todos" />} />
                    <Route path="team/notes" element={<AdminTeamView module="team-notes" />} />
                    <Route path="players" element={<UserAdministrationView module="players" />} />
                    <Route path="permissions" element={<UserAdministrationView module="permissions" />} />
                    <Route path="cosmetics" element={<AdminManagementView module="cosmetics" />} />
                    <Route path="skins" element={<SkinCatalogAdminView />} />
                    <Route path="friends" element={<AdminSocialView module="friends" />} />
                    <Route path="clans" element={<AdminSocialView module="clans" />} />
                    <Route path="parties" element={<AdminSocialView module="parties" />} />
                    <Route path="networks" element={<AdminSocialView module="networks" />} />
                    <Route path="public-servers" element={<AdminSocialView module="public-servers" />} />
                    <Route path="translations" element={<AdminManagementView module="translations" />} />
                    <Route path="moderation" element={<UserAdministrationView module="moderation" />} />
                    <Route path="moderation/bans" element={<UserAdministrationView module="bans" />} />
                    <Route path="moderation/mutes" element={<UserAdministrationView module="mutes" />} />
                    <Route
                        path="moderation/settings"
                        element={<UserAdministrationView module="moderation-settings" />}
                    />
                    <Route path="forum/analytics" element={<AdminForumView module="forum-analytics" />} />
                    <Route path="forum/structure" element={<AdminForumView module="forum-structure" />} />
                    <Route path="forum/permissions" element={<AdminForumView module="forum-permissions" />} />
                    <Route path="forum/labels" element={<AdminForumView module="forum-labels" />} />
                    <Route path="forum/reports" element={<AdminForumView module="forum-reports" />} />
                    <Route path="forum/suggestions" element={<AdminForumView module="forum-suggestions" />} />
                    <Route path="forum/blog" element={<AdminForumView module="forum-blog" />} />
                    <Route path="forum/settings" element={<AdminForumView module="forum-settings" />} />
                    <Route path="commerce" element={<AdminCommerceView module="commerce" />} />
                    <Route path="commerce/customers" element={<AdminCommerceView module="customers" />} />
                    <Route path="commerce/catalog" element={<AdminCommerceView module="catalog" />} />
                    <Route path="commerce/fields" element={<AdminCommerceView module="fields" />} />
                    <Route path="commerce/coupons" element={<AdminCommerceView module="coupons" />} />
                    <Route path="commerce/orders" element={<AdminCommerceView module="orders" />} />
                    <Route
                        path="commerce/payment-methods"
                        element={<AdminCommerceView module="payment-methods" />}
                    />
                    <Route path="commerce/settings" element={<AdminCommerceView module="commerce-settings" />} />
                    <Route path="users" element={<Navigate to="/admin/players" replace />} />
                    <Route path="forum" element={<Navigate to="/admin/forum/analytics" replace />} />
                    <Route path="store" element={<Navigate to="/admin/commerce" replace />} />
                </Route>
                <Route path="/me" element={<PersonalProfile />} />
                <Route path="/me/settings/security" element={<Security />} />
                <Route path="/account/security" element={<Navigate to="/me/settings/security" replace />} />
                <Route path="/verify-email" element={<VerifyEmail />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/status" element={<SystemStatus />} />
                <Route path="/auth/callback" element={<AuthCallback />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/players/:profileSlug" element={<PublicPlayerProfile />} />
                <Route path="/:profileSlug" element={<PublicPlayerProfile />} />
                <Route path="/community" element={<CommunityHome />} />
                <Route path="/community/blog" element={<CommunityBlog />} />
                <Route path="/community/blog/:slug" element={<CommunityBlog />} />
                <Route path="/community/feedback" element={<CommunityFeedback />} />
                <Route path="/community/feedback/:suggestionId" element={<CommunityFeedback />} />
                <Route path="/community/:page" element={<CommunityPage />} />
                <Route path="*" element={<Navigate to="/" />} />
            </Routes>
            <Footer />
            <ScrollToTopButton />
        </div>
    );
}
