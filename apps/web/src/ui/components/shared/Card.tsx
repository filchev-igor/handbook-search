import type { ReactNode } from 'react';

type CardProps = {
  title?: ReactNode;
  /** A small button on the right of the title. */
  headerAction?: ReactNode;
  footer?: ReactNode;
  /** `compact`: for a row of a list. */
  padding?: 'normal' | 'compact';
  children: ReactNode;
};

export const Card = ({ title, headerAction, footer, padding = 'normal', children }: CardProps) => {
  const hasHeader = Boolean(title) || Boolean(headerAction);
  const hasFooter = Boolean(footer);
  const bodyStyles = padding === 'compact' ? 'px-4 py-3' : 'p-4';

  return (
    <div className="rounded-card border border-border bg-surface">
      {hasHeader && (
        <div className="flex items-center justify-between gap-4 border-b border-border px-4 py-3 text-sm text-muted">
          {/* Also without a title: it keeps the action on the right. */}
          <div className="min-h-5">{title}</div>
          {headerAction}
        </div>
      )}
      <div className={bodyStyles}>{children}</div>
      {hasFooter && <div className="px-4 pb-4 text-sm text-muted">{footer}</div>}
    </div>
  );
};
