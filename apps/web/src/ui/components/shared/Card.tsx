import type { ReactNode } from 'react';

type CardProps = {
  title?: ReactNode;
  footer?: ReactNode;
  /** `compact`: for a row of a list. */
  padding?: 'normal' | 'compact';
  children: ReactNode;
};

export const Card = ({ title, footer, padding = 'normal', children }: CardProps) => {
  const hasTitle = Boolean(title);
  const hasFooter = Boolean(footer);
  const bodyStyles = padding === 'compact' ? 'px-4 py-3' : 'p-4';

  return (
    <div className="rounded-card border border-border bg-surface">
      {hasTitle && <div className="border-b border-border px-4 py-3 text-sm text-muted">{title}</div>}
      <div className={bodyStyles}>{children}</div>
      {hasFooter && <div className="px-4 pb-4 text-sm text-muted">{footer}</div>}
    </div>
  );
};
