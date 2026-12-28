import {
  Activity,
  AlertCircle,
  LayoutDashboard,
  ScrollText,
  Settings,
  User,
} from 'lucide-react';

export const MAIN_MENU = [
  { path: '/dashboard', icon: LayoutDashboard, label: '대시보드' },
  { path: '/repositories', icon: ScrollText, label: '저장소' },
  { path: '/issues', icon: AlertCircle, label: '이슈' },
];

const ACCOUNT_MENU = [
  { path: '/profile', icon: User, label: '내 프로필' },
  { path: '/settings', icon: Settings, label: '설정' },
];
const OWNER_MENU = [{ path: '/ai-usage', icon: Activity, label: 'AI 사용량' }];

export const getAccountMenu = (user) =>
  user.isOwner ? [...OWNER_MENU, ...ACCOUNT_MENU] : ACCOUNT_MENU;
