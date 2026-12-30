import type { AskSource } from '@/ui/api/contract';

export const SourceListItem = ({ source }: { source: AskSource }) => {
  return (
    <li>
      <a className="text-blue-700 underline" href={source.url} target="_blank" rel="noreferrer">
        {source.title}
      </a>
    </li>
  );
};
