import { Pin } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Button } from '../ui/button';

export default function PinButton({ issue: { title, isPinned }, onToggle }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className="shrink-0"
      aria-label={`${title} 고정`}
      aria-pressed={isPinned}
      onClick={onToggle}
    >
      <Pin className={cn('h-4 w-4', isPinned && 'fill-primary text-primary')} />
    </Button>
  );
}
