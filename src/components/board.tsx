'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ShopView } from '@/lib/api';
import { LANGUAGES } from '@/lib/languages';
import type { Call, Message } from '@/lib/store';
import { play, post, stopSpeaker, unlockSpeaker } from './client';
import { Composer } from './composer';
import { agreed, over, reason, stamp, unsure, upper, useHistory } from './history';
import { Phone } from './icons';
import { COPIES, Prices, rupees } from './slip';

type Heard = { shopAudio?: string; audio: string | null; view: ShopView };
const COUNT = ['No', 'One', 'Two', 'Three'];

export function Board({ id }: { id: string }) {
  const { errands, load } = useHistory();
  const data = errands?.find((e) => e.errand.id === id);
  const shopId = useSearchParams().get('shop');
  const [error, setError] = useState('');
  const [practising, setPractising] = useState(false);
  const [listening, setListening] = useState<string | null>(null);
  const [copied, setCopied] = useState('');
  const [booking, setBooking] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
  const listenRef = useRef<string | null>(null);
  const asked = useRef(false);
  const end = useRef<HTMLDivElement>(null);

  const refresh = useCallback(() => load(id).catch((e: Error) => setError(e.message)), [id, load]);
  const settled = data !== undefined && data.calls.every(over);
  useEffect(() => {
    void refresh();
    if (settled) return;
    const t = setInterval(() => document.visibilityState === 'visible' && void refresh(), 2500);
    return () => clearInterval(t);
  }, [refresh, settled]);

  // Leaving the page silences the call; it still runs to its end.
  useEffect(
    () => () => {
      listenRef.current = null;
      stopSpeaker();
    },
    [],
  );

  const open = data?.calls.find((c) => c.id === shopId);
  const openTurns = open?.status === 'live' ? open.turns.length : 0;
  useEffect(() => {
    if (openTurns || asked.current) end.current?.scrollIntoView({ block: 'end' });
  }, [openTurns, asking]);

  function listenTo(callId: string | null) {
    stopSpeaker();
    listenRef.current = callId;
    setListening(callId);
  }

  async function practise(calls: Call[]) {
    unlockSpeaker();
    setPractising(true);
    setError('');
    listenTo(calls[0].id);
    const results = await Promise.allSettled(
      calls.map(async (c) => {
        const hear = async (audio: string | null | undefined) => {
          if (listenRef.current === c.id) await play(audio ?? null);
        };
        let r = await post<Heard>(`/api/call/${c.id}/answer`, { practice: true });
        void refresh();
        await hear(r.audio);
        while (r.view.status === 'live') {
          r = await post<Heard>(`/api/call/${c.id}/practice`);
          void refresh();
          await hear(r.shopAudio);
          await hear(r.audio);
        }
      }),
    );
    const failed = results.find((r) => r.status === 'rejected');
    if (failed) setError((failed.reason as Error).message);
    listenTo(null);
    setPractising(false);
    void refresh();
  }

  async function book(c: Call) {
    listenTo(null);
    unlockSpeaker();
    setBooking(true);
    setError('');
    try {
      await post(`/api/errand/${id}/book`, { callId: c.id });
      await refresh();
      if (c.practice) {
        const r = await post<Heard>(`/api/call/${c.id}/confirm`);
        await play(r.audio);
        await refresh();
      }
    } catch (e) {
      setError((e as Error).message);
    }
    setBooking(false);
  }

  async function ask(body: FormData | { text: string }) {
    asked.current = true;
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
        {error ? (
          <>
            <p role="alert" className="text-xl font-semibold">{error}</p>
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
  const fresh = calls.every((c) => c.status === 'ringing') && !practising;
  const link = (c: Call) => `${location.origin}/c/${c.id}`;
  const headline = booked
    ? `Booked. ${booked.shop} comes ${booked.time} for ${rupees(booked.price!)}.`
    : settled
      ? best
        ? `${COUNT[quotes.length]} of ${calls.length} agreed. Best is ${best.shop}: ${rupees(best.price!)}, ${best.time}.`
        : `No one agreed within ${rupees(errand.limit)}.`
      : fresh
        ? `${COUNT[calls.length]} calls are ready.`
        : best
          ? `${best.shop} agreed at ${rupees(best.price!)}. Still talking to the others.`
          : 'I am on the calls now.';

  const slip = (c: Call, whole: boolean) => {
    const i = calls.indexOf(c);
    const mark = stamp(c);
    return (
      <article className="slip w-full" style={{ '--copy': COPIES[i % 3] } as React.CSSProperties}>
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xl leading-tight font-semibold">{c.shop}</h2>
          <p className="font-hand whitespace-nowrap text-serial">No. {i + 1}</p>
        </div>
        <p className="mb-3 text-sm text-soft">In {LANGUAGES[c.lang].name}{c.practice ? '. Practice, AI plays the shop' : ''}</p>
        <Prices bids={c.bids} final={c.status === 'done' ? c.price : null} />
        <p className={`chip mt-4 ${mark.tone}`}>{mark.text}</p>
        {agreed(c) ? (
          <p className="mt-1 font-hand text-[30px] leading-tight">{rupees(c.price!)}, {c.time}</p>
        ) : over(c) ? (
          <p className="mt-2 font-semibold">{reason(c)}{c.time ? `. Could come ${c.time}` : ''}</p>
        ) : null}
        {!!c.notes?.length && (
          <div className="mt-3">
            <p className="text-sm text-soft">Also said</p>
            <ul className="mt-0.5 list-disc space-y-0.5 pl-5">{c.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          </div>
        )}
        {c.sure !== undefined && (agreed(c) || (c.outcome === 'not_firm' && unsure(c))) && (
          <p className="mt-3 text-sm text-soft">Sure it was a real yes: {Math.round(c.sure * 100)}%. I need 80%.</p>
        )}
        {!whole && c.status === 'live' && <p className="mt-3 line-clamp-3">“{c.turns.at(-1)?.en}”</p>}

        <div className="mt-4 flex flex-wrap gap-2">
          {agreed(c) && !booked && (settled || !practising) && (
            <button className="btn btn-yes" disabled={booking} onClick={() => void book(c)}>{booking ? 'Booking' : `Book at ${rupees(c.price!)}`}</button>
          )}
          {c.status === 'live' && practising && (
            <button className="btn btn-line" aria-pressed={listening === c.id} onClick={() => listenTo(listening === c.id ? null : c.id)}>{listening === c.id ? 'Mute' : 'Listen'}</button>
          )}
          {!whole && c.turns.length > 0 && <Link className="btn btn-line" href={`/e/${id}?shop=${c.id}`}>Open conversation</Link>}
          {c.status === 'ringing' && !practising && (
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
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-56px)] max-w-6xl flex-col px-5 lg:min-h-dvh lg:px-8">
      <div className="flex-1 py-8">
        {open ? (
          <>
            <Link href={`/e/${id}`} className="font-semibold underline underline-offset-4">All {calls.length} shops</Link>
            <h1 className="mt-3 text-[28px] leading-tight font-semibold">{open.shop}, about: {errand.job}</h1>
            <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
              <ol className="order-2 space-y-4 lg:order-1" aria-label="Conversation">
                {!open.turns.length && <li className="text-soft">The conversation shows here once the shop picks up.</li>}
                {open.turns.map((t, k) => (
                  <li key={k} className={t.who === 'caller' ? 'mine' : 'theirs'}>
                    <p className="text-sm opacity-85">{t.who === 'shop' ? open.shop : 'Thoda Kam'}</p>
                    <p>{t.en}</p>
                    {open.lang !== 'en' && <p lang={LANGUAGES[open.lang].code} className="mt-1 text-sm opacity-85">{t.text}</p>}
                  </li>
                ))}
              </ol>
              <div className="order-1 lg:sticky lg:top-8 lg:order-2">{slip(open, true)}</div>
            </div>
          </>
        ) : (
          <>
            {errand.said && <p className="mine whitespace-pre-line">{errand.said}</p>}
            <h1 aria-live="polite" className="mt-7 max-w-[40ch] text-[28px] leading-tight font-semibold text-balance sm:text-[34px]">{headline}</h1>
            <p className="mt-2 text-soft">{upper(errand.job)}, {errand.when}. Your limit of {rupees(errand.limit)} stays with me.</p>
            {fresh && (
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                <button className="btn btn-main" onClick={() => void practise(calls)}>Hear a practice round</button>
                <p className="text-soft">AI plays the shops. For real quotes, send each shop its call link.</p>
              </div>
            )}
            {settled && !best && <Link href="/" className="btn btn-main mt-5">Try again with a new limit</Link>}
            <ul className="mt-8 grid items-start gap-6 md:grid-cols-2 xl:grid-cols-3">{calls.map((c) => <li key={c.id}>{slip(c, false)}</li>)}</ul>
          </>
        )}

        {(chat.length > 0 || asking) && (
          <ol className="mt-10 max-w-3xl space-y-4" aria-label="Your questions">
            {chat.map((m, k) => <li key={k} className={m.who === 'you' ? 'mine' : 'max-w-[60ch] text-lg'}>{m.text}</li>)}
            {asking && <li className="mine">{asking}</li>}
            {asking && <li role="status" className="text-soft">Checking the calls</li>}
          </ol>
        )}
        {error && <p role="alert" className="mt-5 font-semibold text-serial">{error}</p>}
        <div ref={end} className="scroll-mb-28" />
      </div>
      {calls.some((c) => c.turns.length > 0) && (
        <div className="dock"><Composer label="Ask about these calls" hint="Who can come earliest?" busy={asking !== null} onSend={(b) => void ask(b)} onError={setError} /></div>
      )}
    </div>
  );
}
