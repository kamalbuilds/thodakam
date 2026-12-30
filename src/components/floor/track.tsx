import type { Call } from '@/lib/store';
import { agreed, over } from '../history';
import { rupees } from '../slip';
import { at, type Scale } from './stage';

/** Our offer and the shop's price on one ruled line. They close in on each other as the two bargain. */
export function Track({ call, scale, limit }: { call: Call; scale: Scale; limit: number }) {
  const asks = call.bids.filter((b) => b.by === 'shop').map((b) => b.price);
  const ask = agreed(call) ? call.price : (asks.at(-1) ?? null);
  const was = asks.findLast((p) => p !== ask);
  const offer = agreed(call) ? null : (call.bids.findLast((b) => b.by === 'us')?.price ?? null);
  const g = ask === null ? 1 : at(ask, scale);
  const vars = { '--ours': Math.min(g, offer === null ? 0 : at(offer, scale)), '--shop': g, '--limit': at(limit, scale), '--chars': scale.chars };
  return (
    <div className="track" style={vars as React.CSSProperties}>
      <p className="sr-only">
        {ask === null ? 'The shop has not named a price yet.' : `${agreed(call) ? 'Agreed at' : 'The shop asks'} ${rupees(ask)}${was ? `, was ${rupees(was)}` : ''}.`}
        {offer !== null && ` We offer ${rupees(offer)}.`}
      </p>
      <div aria-hidden="true">
        <span className="track-limit" />
        <span className="track-rule" />
        {offer !== null && ask !== null && <span className="track-gap" />}
        {offer !== null && (
          <span className="track-ours">
            <span className="track-note">{over(call) ? 'We offered' : 'We offer'}</span>
            {rupees(offer)}
          </span>
        )}
        {ask === null && call.status === 'live' && <span className="track-note track-none">No price yet</span>}
        {ask !== null && (
          <span className={`track-shop ${agreed(call) ? 'text-yes' : ''}`}>
            <span className="track-note">{was ? <s key={was} className="struck font-hand text-lg no-underline">{rupees(was)}</s> : agreed(call) ? 'Agreed at' : 'Shop asks'}</span>
            {rupees(ask)}
          </span>
        )}
      </div>
    </div>
  );
}
