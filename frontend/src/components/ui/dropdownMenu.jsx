import {
  cloneElement,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { cn } from '../../lib/utils';

const DropdownMenuContext = createContext(null);

export function DropdownMenu({ children }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleClick = (event) => {
      if (!menuRef.current.contains(event.target)) setOpen(false);
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <DropdownMenuContext.Provider value={{ open, setOpen }}>
      <div ref={menuRef} className="relative">
        {children}
      </div>
    </DropdownMenuContext.Provider>
  );
}

export function DropdownMenuTrigger({ children }) {
  const { open, setOpen } = useContext(DropdownMenuContext);
  return cloneElement(children, {
    onClick: () => setOpen(!open),
    'aria-expanded': open,
  });
}

export function DropdownMenuContent({ className, ...props }) {
  const { open } = useContext(DropdownMenuContext);
  if (!open) return null;
  return (
    <div
      className={cn(
        'absolute right-0 z-50 mt-1 min-w-32 rounded-md border bg-popover p-1 text-popover-foreground shadow-md',
        className,
      )}
      {...props}
    />
  );
}

export function DropdownMenuItem({
  className,
  onClick,
  asChild = false,
  children,
  ...props
}) {
  const { setOpen } = useContext(DropdownMenuContext);
  const itemProps = {
    ...props,
    className: cn(
      'flex w-full cursor-pointer items-center gap-2 rounded-sm px-3 py-2 text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none',
      className,
    ),
    onClick: () => {
      setOpen(false);
      onClick?.();
    },
  };
  if (asChild) return cloneElement(children, itemProps);
  return (
    <button type="button" {...itemProps}>
      {children}
    </button>
  );
}
