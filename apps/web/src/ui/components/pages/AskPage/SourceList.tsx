import type { AskSource } from '@/ui/api/contract';

export const SourceList = ({ sources }: { sources: AskSource[] }) => {
  return (
    <nav className="mt-4" aria-labelledby="sources-title">
      <h2 id="sources-title" className="font-medium">
        Sources
      </h2>
      <ul className="mt-1 list-disc pl-5">
        {sources.map(({ title, url }) => (
          <li key={url}>
            <a className="text-blue-700 underline" href={url} target="_blank" rel="noreferrer">
              {title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
};
