'use client';
import type { Call, Errand } from '@/lib/store';
import { SHOP_TEXT } from '@/lib/shop-text';
import { rupees } from './slip';

/** For the customer's slip of an agreed shop. The message goes to the shop, so it is in the shop's language. */
export function QuoteActions({ call, errand, main = false }: { call: Call; errand: Errand; main?: boolean }) {
  if (call.outcome !== 'quote') return null;
  const t = SHOP_TEXT[call.lang];
  const path = `/q/${call.id}`;
  const message = () =>
    [`${t.qTitle}: ${call.shop}, ${rupees(call.price!)}`, errand.bookedCallId === call.id ? t.qBooked : '', location.origin + path].filter(Boolean).join('\n');
  return (
    <>
      {!main && <a className="btn btn-line" href={path} target="_blank" rel="noreferrer">Open quote</a>}
      <a className={`btn ${main ? 'btn-yes' : 'btn-line'}`} href={`https://wa.me/?text=${encodeURIComponent(message())}`} target="_blank" rel="noreferrer">Send quote to shop</a>
    </>
  );
}
