import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Github, LogOut, Menu, User, X } from 'lucide-react';
import { getAccountMenu, MAIN_MENU } from './navigation';
import { useAuth } from '../../hooks/use-auth';
import { cn } from '../../lib/cn';
import Avatar from '../avatar';
import LogoutDialog from './logout-dialog';
import { ModeToggle } from './mode-toggle';
import { Button } from '../ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';

const HOME_MENU = [
  { href: '/examples', label: '예시 분석' },
  { href: '/#features', label: '기능' },
  { href: '/#guide', label: '이용 안내' },
];

export default function Navbar() {
  const { user } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);

  const closeMenu = () => setIsMenuOpen(false);

  return (
    <header className="sticky top-0 z-50 w-full bg-background/95 backdrop-blur">
      <div className="flex h-14 items-center gap-6 border-b px-4 md:px-8">
        <Link
          to="/"
          className="bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-xl font-bold text-transparent dark:from-purple-400 dark:to-indigo-400"
        >
          AIssue
        </Link>
        {!user && (
          <nav className="hidden gap-6 text-sm text-muted-foreground md:flex">
            {HOME_MENU.map(({ href, label }) => (
              <Link key={href} to={href} className="hover:text-foreground">
                {label}
              </Link>
            ))}
          </nav>
        )}

        <div className="ml-auto flex items-center gap-2">
          <ModeToggle />
          {user ? (
            <ProfileMenu user={user} onLogout={() => setIsLogoutOpen(true)} />
          ) : (
            <Button asChild size="sm" className="gap-1">
              <Link to="/login">
                <Github className="h-4 w-4" />
                시작하기
              </Link>
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label={isMenuOpen ? '메뉴 닫기' : '메뉴 열기'}
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            {isMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </Button>
        </div>
      </div>

      {isMenuOpen && (
        <nav aria-label="모바일 메뉴" className="border-b p-2 md:hidden">
          {user
            ? [...MAIN_MENU, ...getAccountMenu(user)].map(
                ({ path, icon: Icon, label }) => (
                  <NavLink
                    key={path}
                    to={path}
                    onClick={closeMenu}
                    className={({ isActive }) =>
                      cn(
                        'flex h-11 items-center gap-3 rounded-md px-3 text-sm font-medium',
                        isActive && 'bg-secondary',
                      )
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </NavLink>
                ),
              )
            : HOME_MENU.map(({ href, label }) => (
                <Link
                  key={href}
                  to={href}
                  onClick={closeMenu}
                  className="flex h-11 items-center px-3 text-sm font-medium"
                >
                  {label}
                </Link>
              ))}
        </nav>
      )}

      <LogoutDialog
        open={isLogoutOpen}
        onClose={() => setIsLogoutOpen(false)}
      />
    </header>
  );
}

function ProfileMenu({ user, onLogout }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        <Button variant="ghost" size="icon" aria-label="내 계정 메뉴">
          <Avatar user={user} className="h-8 w-8" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56">
        <div className="flex items-center gap-3 border-b p-2">
          <Avatar user={user} className="h-10 w-10" />
          <p className="truncate text-sm font-medium">@{user.username}</p>
        </div>
        <DropdownMenuItem asChild>
          <Link to="/profile">
            <User className="h-4 w-4" />내 프로필
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem className="text-destructive" onClick={onLogout}>
          <LogOut className="h-4 w-4" />
          로그아웃
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
