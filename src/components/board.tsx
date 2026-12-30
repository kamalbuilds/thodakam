'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Call, Message } from '@/lib/store';
import { post, stopSpeaker } from './client';
import { Composer } from './composer';
import { dispatch, hear, keep, useFloor } from './floor/lines';
import { Listen } from './floor/listen';
import { Row } from './floor/row';
import { playLine, unlock } from './floor/sound';
import { at, scaleOf } from './floor/stage';
import { agreed, over, upper, useHistory } from './history';
import { Phone } from './icons';
import { Kept } from './kept';
import { QuoteActions } from './quote-actions';
import { rupees } from './slip';
import { Tell } from './tell';
import { timeNow } from '@/lib/tell';

const COUNT = ['No', 'One', 'Two', 'Three'];

export function Board({ id }: { id: string }) {
  const { errands, load } = useHistory();
  const { lines, heard } = useFloor();
  const data = errands?.find((e) => e.errand.id === id);
  const router = useRouter();
  const shopId = useSearchParams().get('shop');
  const [error, setError] = useState('');
  const [lost, setLost] = useState('');
  const [copied, setCopied] = useState('');
  const [booking, setBooking] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
  const cameFromFloor = useRef(false);
  const end = useRef<HTMLDivElement>(null);

  const refresh = useCallback(() => load(id).then(() => setLost(''), (e: Error) => setLost(e.message)), [id, load]);
  const settled = data !== undefined && data.calls.every(over);
  // A real shop learns of the booking from its own call page or from the quote we ask the customer to send.
  const untold = data?.calls.find((c) => c.id === data.errand.bookedCallId && !c.practice && !c.booked);
  const watching = !settled || untold !== undefined;
  useEffect(() => {
    void refresh();
    if (!watching) return;
    const t = setInterval(() => document.visibilityState === 'visible' && void refresh(), 2500);
    return () => clearInterval(t);
  }, [refresh, watching]);

  // Leaving the page silences the calls; they still run to their end.
  useEffect(() => () => hear(null), []);

  const open = data?.calls.find((c) => c.id === shopId);
  const openId = open?.id;
  const running = data?.calls.filter((c) => lines[c.id] && !lines[c.id].error) ?? [];
  const nextUp = running[0]?.id ?? null;
  const heardEnded = heard !== null && !running.some((c) => c.id === heard);
  useEffect(() => {
    if (openId) hear(openId);
  }, [openId]);
  // On the floor, when the call you hear ends, you hear one that is still going.
  useEffect(() => {
    if (!openId && heardEnded && !booking) hear(nextUp);
  }, [openId, heardEnded, nextUp, booking]);
  useEffect(() => {
    if (!shopId) cameFromFloor.current = true;
  }, [shopId]);
  const close = () => (cameFromFloor.current ? router.back() : router.replace(`/e/${id}`, { scroll: false }));

  useEffect(() => {
    if (asking) end.current?.scrollIntoView({ block: 'end' });
  }, [asking]);

  async function book(c: Call) {
    setBooking(true);
    stopSpeaker();
    unlock();
    hear(c.id);
    setError('');
    try {
      await post(`/api/errand/${id}/book`, { callId: c.id });
      await refresh();
      if (c.practice) {
        const { audio } = await post<{ audio: string }>(`/api/call/${c.id}/confirm`);
        keep(c.id, c.turns.length, audio);
        await refresh();
        await playLine(c.id, audio);
      }
    } catch (e) {
      setError((e as Error).message);
    }
    setBooking(false);
  }

  async function ask(body: FormData | { text: string }) {
    setAsking(body instanceof FormData ? 'Your voice question' : body.text);
    setError('');
    try {
      await post<{ chat: Message[] }>(`/api/errand/${id}/ask`, body);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setAsking(null);
  }

  if (!data)
    return (
      <div className="mx-auto max-w-5xl px-5 py-16">
        {lost ? (
          <>
            <p role="alert" className="text-xl font-semibold">{lost}</p>
            <Link href="/" className="btn btn-main mt-5">Start a new errand</Link>
          </>
        ) : (
          <p role="status" className="text-soft">Opening your slips</p>
        )}
      </div>
    );

  const { errand, calls, chat } = data;
  const quotes = calls.filter(agreed).sort((a, b) => a.price! - b.price!);
  const best = quotes[0];
  const booked = calls.find((c) => c.id === errand.bookedCallId);
  const fresh = calls.every((c) => c.status === 'ringing' && !lines[c.id]);
  const onHold = calls.filter((c) => c.practice && c.status === 'live' && !lines[c.id]);
  const stopped = !running.length && (onHold.length > 0 || calls.some((c) => lines[c.id]?.error));
  const canBook = !booked && !running.length;
  const scale = scaleOf(calls, errand.limit);
  const hrefOf = (c: Call) => `/e/${id}?shop=${c.id}`;
  const link = (c: Call) => `${location.origin}/c/${c.id}`;
  const headline = booked
    ? `${untold ? `Booked. Now tell ${booked.shop}: ` : `Booked. ${booked.shop} comes `}${timeNow(booked.time!, booked.agreedAt)}${untold ? ',' : ' for'} ${rupees(booked.price!)}.`
    : settled
      ? best
        ? `${COUNT[quotes.length]} of ${calls.length} agreed. Best is ${best.shop}: ${rupees(best.price!)}, ${timeNow(best.time!, best.agreedAt)}.`
        : `No one agreed within ${rupees(errand.limit)}.`
      : fresh
        ? `${COUNT[calls.length]} calls are ready.`
        : best
          ? `${best.shop} agreed at ${rupees(best.price!)}. ${stopped ? 'The other calls stopped.' : 'Still talking to the others.'}`
          : stopped
            ? 'The calls stopped before the end.'
            : 'I am on the calls now.';

  const bookButton = (c: Call, main: boolean) => (
    <button className={`btn ${main ? 'btn-yes' : 'btn-line'}`} disabled={booking} onClick={() => void book(c)}>{booking ? 'Booking' : `Book ${c.shop}`}</button>
  );
  const actions = (c: Call) => {
    if (c.status === 'ringing' && !lines[c.id])
      return (
        <>
          <a className="btn btn-line" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${errand.job}, ${errand.when}. ${link(c)}`)}`}><Phone size={18} /> Send on WhatsApp</a>
          <button
            className="btn btn-line"
            onClick={async () => {
              await navigator.clipboard.writeText(link(c));
              setCopied(c.id);
            }}
          >
            {copied === c.id ? 'Link copied' : 'Copy call link'}
          </button>
        </>
      );
    if (!agreed(c)) return null;
    return (
      <>
        {canBook && c !== best && bookButton(c, false)}
        <QuoteActions call={c} errand={errand} />
      </>
    );
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-56px)] max-w-6xl flex-col px-5 lg:min-h-dvh lg:px-8">
      <div className="flex-1 py-5 sm:py-8">
        {errand.said && (fresh || settled) && <p className="mine mb-6 whitespace-pre-line">{errand.said}</p>}
        <h1 aria-live="polite" className="max-w-[40ch] text-2xl leading-tight font-semibold text-balance sm:text-[34px]">{headline}</h1>
        <p className={`mt-2 text-soft ${fresh || settled ? '' : 'max-sm:hidden'}`}>{upper(errand.job)}, {errand.when}. Your limit is {rupees(errand.limit)}. The shops are not told that.</p>
        {fresh && (
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <button className="btn btn-main" onClick={() => dispatch(calls, load)}>Hear a practice round</button>
            <p className="text-soft">AI plays the shops. For real quotes, send each shop its call link.</p>
          </div>
        )}
        {onHold.length > 0 && <button className="btn btn-main mt-4" onClick={() => dispatch(onHold, load)}>Carry on with the calls</button>}
        {best && canBook && <div className="mt-5">{bookButton(best, true)}</div>}
        {booked && untold && (
          <div className="mt-5">
            <div className="flex"><QuoteActions call={booked} errand={errand} main /></div>
            <p className="mt-2 text-soft">Send it the quote on WhatsApp so it knows you booked.</p>
          </div>
        )}
        {settled && !best && <Link href="/" className="btn btn-main mt-5">Try again with a new limit</Link>}
        {settled && <Tell errandId={id} lang={errand.lang} />}

        <section aria-label="Calls" className="bill-book" style={{ '--limit': at(errand.limit, scale), '--chars': scale.chars } as React.CSSProperties}>
          <p className="bill-head">{calls.some((c) => c.practice || lines[c.id]) ? 'Practice round. AI plays the shops.' : 'One line for each shop'}</p>
          <div className="bill-scale"><div className="track"><p className="track-limit-name">Your limit {rupees(errand.limit)}</p></div></div>
          <ul>
            {calls.map((c, n) => (
              <Row key={c.id} call={c} n={n} href={hrefOf(c)} scale={scale} limit={errand.limit} line={lines[c.id]} heard={heard === c.id} whole={settled} onRetry={() => dispatch([c], load)}>
                {actions(c)}
              </Row>
            ))}
          </ul>
        </section>
        <Listen calls={calls} open={open} hrefOf={hrefOf} scale={scale} limit={errand.limit} lines={lines} heard={heard} onClose={close} onRetry={(c) => dispatch([c], load)}>
          {open && (open === best && canBook ? bookButton(open, true) : actions(open))}
        </Listen>

        {booked && (
          <section aria-labelledby="after" className="mt-8 max-w-xl">
            <h2 id="after" className="mb-3 text-xl font-semibold">After the job</h2>
            <Kept errand={errand} call={booked} onSaved={() => void refresh()} />
          </section>
        )}

        {(chat.length > 0 || asking) && (
          <ol className="mt-10 max-w-3xl space-y-4" aria-label="Your questions">
            {chat.map((m, k) => <li key={k} className={m.who === 'you' ? 'mine' : 'max-w-[60ch] text-lg'}>{m.text}</li>)}
            {asking && <li className="mine">{asking}</li>}
            {asking && <li role="status" className="text-soft">Checking the calls</li>}
          </ol>
        )}
        {(error || lost) && <p role="alert" className="mt-5 font-semibold text-serial">{error || lost}</p>}
        <div ref={end} className="scroll-mb-28" />
      </div>
      {calls.some((c) => c.turns.length > 0) && (
        <div className={`dock ${settled ? '' : 'max-lg:hidden'}`}><Composer label="Ask about these calls" hint="Who can come earliest?" busy={asking !== null} onSend={(b) => void ask(b)} onError={setError} /></div>
      )}
    </div>
  );
}
