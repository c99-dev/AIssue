import { Activity, createContext, useContext } from 'react';
import { cn } from '../../lib/cn';

const TabsContext = createContext(null);

export function Tabs({ value, onValueChange, className, children }) {
  return (
    <TabsContext.Provider value={{ value, onValueChange }}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  );
}

export function TabsList({ className, ...props }) {
  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex h-10 max-w-full items-center overflow-x-auto rounded-md bg-muted p-1 text-muted-foreground',
        className,
      )}
      {...props}
    />
  );
}

export function TabsTrigger({ value, className, ...props }) {
  const tabs = useContext(TabsContext);
  const isSelected = tabs.value === value;
  return (
    <button
      type="button"
      role="tab"
      aria-selected={isSelected}
      onClick={() => tabs.onValueChange(value)}
      className={cn(
        'cursor-pointer rounded-sm px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        isSelected
          ? 'bg-background text-foreground shadow-sm'
          : 'hover:text-foreground',
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({ value, className, ...props }) {
  const tabs = useContext(TabsContext);
  // 다른 탭을 보는 동안에도 진행 중인 분석과 답변의 상태를 남겨 둔다.
  return (
    <Activity mode={tabs.value === value ? 'visible' : 'hidden'}>
      <div role="tabpanel" className={cn('mt-4', className)} {...props} />
    </Activity>
  );
}
