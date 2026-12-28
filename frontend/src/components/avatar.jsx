import { User } from 'lucide-react';
import { cn } from '../lib/utils';

export default function Avatar({ user, className }) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted',
        className,
      )}
    >
      {user.avatarUrl ? (
        <img
          src={user.avatarUrl}
          alt=""
          className="h-full w-full object-cover"
        />
      ) : (
        <User className="h-1/2 w-1/2 text-muted-foreground" />
      )}
    </span>
  );
}
