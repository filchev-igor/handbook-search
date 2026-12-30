import type { AskSource } from '@/ui/api/contract';

import { SourceListItem } from './SourceListItem';

export const SourceList = ({ sources }: { sources: AskSource[] }) => {
  return (
    <nav className="mt-4" aria-labelledby="sources-title">
      <h2 id="sources-title" className="font-medium">
        Sources
      </h2>
      <ul className="mt-1 list-disc pl-5">
        {sources.map((source) => (
          <SourceListItem key={source.url} source={source} />
        ))}
      </ul>
    </nav>
  );
};
