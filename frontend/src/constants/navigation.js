import {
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

export const ACCOUNT_MENU = [
  { path: '/profile', icon: User, label: '내 프로필' },
  { path: '/settings', icon: Settings, label: '설정' },
];
