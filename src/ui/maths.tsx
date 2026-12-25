import { Fragment, type ReactNode } from 'react';

const FRACTION = /(?:(\d+) )?(-?[\d?]+)\/([\d?]+)/g;
const tidy = (text: string): string => text.replace(/(?<![A-Za-z])-(?=\s?[\dx(?])/g, '−').replace(/(?<=[\d)°x]) - /g, ' − ');

const KEY = /((?<![A-Za-z\d])[-−]?\$?\d[\d,]*(?:\.\d+)?(?:%|°| ml\b| m\b| litres?\b)?)/;
const marked = (text: string, keys: boolean): ReactNode => (keys ? text.split(KEY).map((bit, i) => (i % 2 ? <b className="key" key={i}>{bit}</b> : bit)) : text);

export function Maths({ children, keys = false }: { children: string; keys?: boolean }): ReactNode {
  const parts: ReactNode[] = [];
  let from = 0;
  for (const hit of children.matchAll(FRACTION)) {
    const [all, whole, top, bottom] = hit;
    parts.push(marked(tidy(children.slice(from, hit.index)), keys));
    parts.push(
      <span className={`fraction-wrap ${keys ? 'key' : ''}`} key={hit.index}>
        {whole && <span className="whole">{whole}</span>}
        <span className="fraction" role="img" aria-label={`${top} over ${bottom}`}>
          <span>{tidy(top!)}</span>
          <span>{bottom}</span>
        </span>
      </span>,
    );
    from = hit.index + all.length;
  }
  parts.push(marked(tidy(children.slice(from)), keys));
  return parts.map((p, i) => <Fragment key={i}>{p}</Fragment>);
}
