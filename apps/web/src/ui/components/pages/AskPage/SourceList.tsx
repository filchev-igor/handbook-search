import type { AskSource } from '@/ui/api/contract';

import { SourceListItem } from './SourceListItem';

export const SourceList = ({ sources }: { sources: AskSource[] }) => {
  return (
    <nav className="mt-6" aria-labelledby="sources-title">
      <h2 id="sources-title" className="font-semibold">
        Sources
      </h2>
      <ul className="mt-2 space-y-2">
        {sources.map((source) => (
          <SourceListItem key={source.url} source={source} />
        ))}
      </ul>
    </nav>
  );
};
