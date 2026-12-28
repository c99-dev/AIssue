import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getAccountMenu, MAIN_MENU } from './navigation';
import { useAuth } from '../../hooks/use-auth';
import { cn } from '../../lib/cn';

const STORAGE_KEY = 'sidebarCollapsed';

// 768px보다 좁은 화면에서는 상단 메뉴가 대신한다.
export default function Sidebar() {
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem(STORAGE_KEY) === 'true',
  );
  const ToggleIcon = collapsed ? ChevronRight : ChevronLeft;
  const toggleLabel = collapsed ? '사이드바 펼치기' : '사이드바 접기';

  const toggle = () => {
    localStorage.setItem(STORAGE_KEY, String(!collapsed));
    setCollapsed(!collapsed);
  };

  const renderMenu = ({ path, icon: Icon, label }) => (
    <NavLink
      key={path}
      to={path}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        cn(
          'flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors hover:bg-accent',
          collapsed && 'justify-center',
          isActive && 'bg-secondary',
        )
      }
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className={cn(collapsed && 'sr-only')}>{label}</span>
    </NavLink>
  );

  return (
    <aside
      className={cn(
        'sticky top-14 hidden h-[calc(100dvh-3.5rem)] shrink-0 flex-col border-r p-4 transition-[width] md:flex',
        collapsed ? 'w-20' : 'w-64',
      )}
    >
      <button
        type="button"
        onClick={toggle}
        aria-label={toggleLabel}
        className={cn(
          'mb-4 flex h-10 cursor-pointer items-center gap-3 rounded-md px-3 text-sm text-muted-foreground hover:bg-accent',
          collapsed && 'justify-center',
        )}
      >
        <ToggleIcon className="h-4 w-4 shrink-0" />
        {!collapsed && toggleLabel}
      </button>
      <nav aria-label="주 메뉴" className="flex flex-1 flex-col border-t pt-4">
        <div className="flex-1 space-y-1">{MAIN_MENU.map(renderMenu)}</div>
        <div className="space-y-1 border-t pt-4">
          {getAccountMenu(user).map(renderMenu)}
        </div>
      </nav>
    </aside>
  );
}
