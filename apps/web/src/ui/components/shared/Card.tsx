import type { ReactNode } from 'react';

type CardProps = {
  title?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
};

export const Card = ({ title, footer, children }: CardProps) => {
  const hasTitle = Boolean(title);
  const hasFooter = Boolean(footer);

  return (
    <div className="rounded-card border border-border bg-surface">
      {hasTitle && <div className="border-b border-border px-4 py-3 text-sm text-muted">{title}</div>}
      <div className="p-4">{children}</div>
      {hasFooter && <div className="px-4 pb-4 text-sm text-muted">{footer}</div>}
    </div>
  );
};
