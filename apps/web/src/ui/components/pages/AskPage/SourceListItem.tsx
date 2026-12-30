import type { AskSource } from '@/ui/api/contract';
import { Card } from '@/ui/components/shared/Card';

export const SourceListItem = ({ source }: { source: AskSource }) => {
  const { pathname } = new URL(source.url);

  return (
    <li>
      <Card padding="compact">
        <div className="flex gap-3">
          <svg
            aria-hidden="true"
            className="mt-1 size-4 shrink-0 text-muted"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M3.5 1.5h6l3 3v10h-9zM9.5 1.5v3h3M6 8h4M6 11h4" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
          <div className="min-w-0">
            <a className="underline" href={source.url} target="_blank" rel="noreferrer">
              {source.title}
            </a>
            <p className="text-sm wrap-break-word text-muted">{pathname}</p>
          </div>
        </div>
      </Card>
    </li>
  );
};
