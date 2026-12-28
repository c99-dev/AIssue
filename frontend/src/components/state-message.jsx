import { AlertCircle, Loader2 } from 'lucide-react';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';

export function Loading({ message }) {
  return (
    <div
      role="status"
      className="flex h-64 flex-col items-center justify-center gap-4 text-muted-foreground"
    >
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p>{message}</p>
    </div>
  );
}

export function ErrorMessage({ error, onRetry }) {
  return (
    <div
      role="alert"
      className="flex h-64 flex-col items-center justify-center gap-4 text-center"
    >
      <AlertCircle className="h-8 w-8 text-destructive" />
      <p>{error.message}</p>
      {onRetry && <Button onClick={onRetry}>다시 시도</Button>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, children }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center p-8 text-center">
        <div className="mb-4 rounded-full bg-primary/10 p-3 text-primary">
          <Icon className="h-6 w-6" />
        </div>
        <h2 className="mb-2 text-lg font-medium">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
        {children && <div className="mt-4">{children}</div>}
      </CardContent>
    </Card>
  );
}
