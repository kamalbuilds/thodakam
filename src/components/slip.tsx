import type { Bid } from '@/lib/store';

export const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
export const COPIES = ['var(--color-copy-1)', 'var(--color-copy-2)', 'var(--color-copy-3)'];

/** The two running columns of a haggle. A price is struck out once a newer one replaces it. */
export function Prices({ bids, final }: { bids: Bid[]; final: number | null }) {
  const column = (by: Bid['by'], label: string) => {
    const list = bids.filter((b) => b.by === by);
    return (
      <div>
        <dt className="text-sm text-soft">{label}</dt>
        <dd className="mt-1 min-h-10 font-hand text-[26px] leading-10">
          {list.map((b, i) => {
            const old = i < list.length - 1 || (final !== null && b.price !== final);
            return (
              <span key={i} className="mr-4 inline-block">
                {old ? <s className="struck text-soft no-underline">{rupees(b.price)}</s> : rupees(b.price)}
              </span>
            );
          })}
        </dd>
      </div>
    );
  };
  return (
    <dl className="grid grid-cols-2 gap-4 border-y border-rule py-3">
      {column('shop', 'Shop asks')}
      {column('us', 'We offer')}
    </dl>
  );
}
