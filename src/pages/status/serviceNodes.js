import { LuActivity, LuKeyRound, LuMessagesSquare, LuRadio, LuShoppingBag, LuUser, LuUsers } from 'react-icons/lu';

// The diagram has a fixed order. Live measurements and list icons are joined by monitor ID.
export const coreServices = [
    { id: 'oauth2-server', name: 'Authentication-Service', icon: LuKeyRound, color: '#ffc16e' },
    { id: 'user-resource-service', name: 'User-Service', icon: LuUser, color: '#74bbff' },
    { id: 'forum-resource-service', name: 'Forum-Service', icon: LuMessagesSquare, color: '#bc9dff' },
    { id: 'social-resource-service', name: 'Social-Service', icon: LuUsers, color: '#f99fcc' },
    { id: 'store-resource-service', name: 'Store-Service', icon: LuShoppingBag, color: '#ff9e74' },
    { id: 'status-service', name: 'Status-Service', icon: LuActivity, color: '#83e8bc' },
    { id: 'realtime-service', name: 'Realtime-Service', icon: LuRadio, color: '#5edfd9' }
];
