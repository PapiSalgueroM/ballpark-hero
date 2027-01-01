import type { ComponentProps } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

// Native WebKit chrome can paint a white button behind the dark theme's light text.
// Keep the real select for keyboard navigation and the touch picker.
export function ClubSelect({ inline, pill, className, ...props }: ComponentProps<'select'> & { inline?: boolean; pill?: boolean }) {
  return (
    <span className={cn('relative block min-w-0 max-w-full text-foreground', inline && 'flex-1')}>
      <select
        {...props}
        className={cn(
          'block w-full min-h-11 appearance-none border border-border !bg-card pl-2 pr-7 text-xs font-bold !text-foreground',
          pill ? 'rounded-full' : 'rounded-lg',
          className,
        )}
      />
      <ChevronDown aria-hidden className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" size={16} />
    </span>
  );
}
