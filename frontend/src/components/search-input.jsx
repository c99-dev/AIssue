import { Search } from 'lucide-react';
import { cn } from '../lib/utils';
import { Input } from './ui/input';

export default function SearchInput({ label, value, onChange, className }) {
  return (
    <div className={cn('relative', className)}>
      <Search className="absolute top-3 left-2.5 h-4 w-4 text-muted-foreground" />
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        className="pl-9"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
