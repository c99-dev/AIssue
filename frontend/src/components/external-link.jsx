import { cn } from '../lib/cn';

export default function ExternalLink({ className, children, ...props }) {
  return (
    <a
      target="_blank"
      rel="noopener noreferrer"
      className={cn('text-link hover:underline', className)}
      {...props}
    >
      {children}
    </a>
  );
}
