import type { ReactNode } from 'react';

/** V2.1 page header (.ph): title, one-line description and optional actions on the right. */
export function PageHeader({ title, sub, acts }: { title: string; sub: string; acts?: ReactNode }) {
  return <div className="ph"><div><h1>{title}</h1><p>{sub}</p></div>{acts !== undefined && <div className="acts">{acts}</div>}</div>;
}
