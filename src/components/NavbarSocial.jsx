import { Link } from 'react-router-dom';
import { FiInbox } from 'react-icons/fi';
import { useSocial } from '../lib/SocialContext.jsx';

export default function NavbarSocial({ mobile = false, onSelect }) {
    const { state } = useSocial();

    return (
        <Link
            to="/notifications"
            onClick={onSelect}
            className={mobile ? 'mobile-nav-item flex items-center justify-between' : 'profile-menu-item'}
        >
            {!mobile && <FiInbox aria-hidden />}
            <span className="flex min-w-0 flex-1 items-center justify-between gap-3">
                Social-Eingang
                {state.unreadCount > 0 && (
                    <b className="rounded-full bg-orange-500 px-2 py-0.5 text-xs text-white">
                        {state.unreadCount > 99 ? '99+' : state.unreadCount}
                        <span className="sr-only"> ungelesen</span>
                    </b>
                )}
            </span>
        </Link>
    );
}
