'use client';
import Link from 'next/link';
import type { Call, Errand } from '@/lib/store';
import { agreed, over, reason, upper, useHistory } from './history';
import { Kept } from './kept';
import { rupees } from './slip';
import { tally } from '@/lib/quote';
import { timeNow } from '@/lib/tell';

type Row = { errand: Errand; call: Call };
const day = (e: Errand) => (e.at ? `. Called ${new Date(e.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : '');
const firstAsk = (c: Call) => c.bids.find((b) => b.by === 'shop')?.price ?? null;

function Rows({ title, rows, empty }: { title: string; rows: Row[]; empty: string }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold">{title} ({rows.length})</h2>
      {!rows.length && <p className="mt-2 text-soft">{empty}</p>}
      {rows.length > 0 && (
        <div className="mt-3 overflow-hidden rounded-ui bg-white">
          <div aria-hidden="true" className="hidden grid-cols-[1.3fr_1fr_1fr_1.6fr] gap-4 border-b-2 border-ink px-5 py-2 text-sm text-soft md:grid">
            <span>Shop</span><span>Price</span><span>Can come</span><span>What they said</span>
          </div>
          <ul>
            {rows.map(({ errand, call: c }) => {
              const asked = firstAsk(c);
              return (
                <li key={c.id} className="border-b border-rule last:border-0">
                  <Link href={`/e/${errand.id}?shop=${c.id}`} className="grid gap-x-4 gap-y-1 px-5 py-3.5 hover:bg-counter/60 md:grid-cols-[1.3fr_1fr_1fr_1.6fr]">
                    <span>
                      <span className="block font-semibold">{c.shop}</span>
                      <span className="block text-sm text-soft">{upper(errand.job)}{day(errand)}{c.practice ? '. Practice' : ''}</span>
                    </span>
                    <span className="font-hand text-xl">
                      {asked && c.price && asked !== c.price ? <s className="mr-2 text-soft decoration-serial decoration-2">{rupees(asked)}</s> : null}
                      {c.price ? rupees(c.price) : asked ? rupees(asked) : <span className="font-sans text-base text-soft">No price</span>}
                    </span>
                    <span>{c.time ? upper(timeNow(c.time, c.agreedAt)) : <span className="text-soft">No time given</span>}</span>
                    <span>
                      {errand.bookedCallId === c.id ? <span className="chip mr-2 text-yes">Booked</span> : !agreed(c) ? <span className="font-semibold">{reason(c)}. </span> : null}
                      {c.notes?.join('. ')}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

export function Results() {
  const { errands, load } = useHistory();
  const held = tally(errands ?? []);
  const rows: Row[] = (errands ?? []).flatMap(({ errand, calls }) => calls.map((call) => ({ errand, call })));
  const done = rows.filter((r) => over(r.call));
  const yes = done.filter((r) => agreed(r.call));
  const no = done.filter((r) => !agreed(r.call));
  // Real shops only, once there is one: an AI playing the shop proves nothing about prices.
  const real = done.filter((r) => !r.call.practice);
  const counted = real.length ? real : done;
  const said = counted.filter((r) => agreed(r.call)).length;
  const booked = yes.filter((r) => r.errand.bookedCallId === r.call.id);
  const saved = booked.filter((r) => !r.call.practice).reduce((n, { call }) => n + Math.max(0, (firstAsk(call) ?? call.price!) - call.price!), 0);
  const open = rows.filter((r) => !over(r.call));

  if (!errands) return <p role="status" className="px-8 py-16 text-soft">Opening your results</p>;
  if (!done.length)
    return (
      <div className="mx-auto max-w-5xl px-5 py-10 lg:px-8">
        <h1 className="text-[34px] leading-tight font-semibold">Results</h1>
        <p className="mt-3 max-w-[52ch] text-lg text-soft">Once a call ends, this page shows who agreed, who did not, the price and when they can come.</p>
        <Link href="/" className="btn btn-main mt-6">Start your first errand</Link>
      </div>
    );

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 lg:px-8">
      <h1 className="max-w-[26ch] text-[30px] leading-tight font-semibold text-balance sm:text-[38px]">
        {real.length ? '' : 'Practice: '}{said} of {counted.length} shops agreed{saved ? `, and bargaining took ${rupees(saved)} off` : ''}.
      </h1>
      <div className="mt-5 flex h-9 max-w-2xl gap-1" role="img" aria-label={`${said} agreed, ${counted.length - said} did not agree`}>
        {[...counted].sort((a, b) => Number(agreed(b.call)) - Number(agreed(a.call))).map((r) => <span key={r.call.id} className={`min-w-1 flex-1 rounded-[3px] ${agreed(r.call) ? 'bg-yes' : 'bg-serial'}`} />)}
      </div>
      <p className="mt-2 text-soft">
        <span className="font-semibold text-yes">{said} agreed</span>, <span className="font-semibold text-serial">{counted.length - said} did not</span>{open.length ? `, ${open.length} still open` : ''}.
        {!real.length ? ' In practice calls AI plays the shop.' : real.length < done.length ? ' Practice calls, where AI plays the shop, are not counted.' : ''}
      </p>

      {booked.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Who is coming</h2>
          <p className="mt-1 text-soft">
            {held.of
              ? `${held.kept} of ${held.of} booked ${held.of === 1 ? 'shop' : 'shops'} came and kept their price.`
              : 'After the job, say if the shop came and kept its price.'}
            {booked.some((r) => r.call.practice) ? ' Practice bookings are not counted.' : ''}
          </p>
          <ul className="mt-3 grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {booked.map(({ errand, call }) => (
              <li key={call.id} className="grid gap-3">
                <Link href={`/e/${errand.id}`} className="slip lift block" style={{ '--copy': 'var(--color-copy-3)' } as React.CSSProperties}>
                  <span className="block font-hand text-[26px] leading-tight">{upper(timeNow(call.time!, call.agreedAt))}</span>
                  <span className="mt-1 block font-semibold">{call.shop}, {rupees(call.price!)}</span>
                  <span className="block text-sm text-soft">{upper(errand.job)}{day(errand)}{call.practice ? '. Practice' : ''}</span>
                </Link>
                <Kept errand={errand} call={call} onSaved={() => void load(errand.id).catch(() => {})} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <Rows title="Agreed" rows={yes} empty="No shop has agreed yet." />
      <Rows title="Did not agree" rows={no} empty="Every shop agreed." />
    </div>
  );
}
