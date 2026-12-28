import { cn } from '../../lib/utils';

export function Switch({ checked, onCheckedChange, ...props }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-primary' : 'bg-input',
      )}
      {...props}
    >
      <span
        className={cn(
          'h-5 w-5 rounded-full bg-background shadow transition-transform',
          checked && 'translate-x-5',
        )}
      />
    </button>
  );
}
