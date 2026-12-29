'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ShopView } from '@/lib/api';
import { LANGUAGES } from '@/lib/languages';
import type { Call, Errand } from '@/lib/store';
import { play, post, read, stopSpeaker, unlockSpeaker } from './client';
import { Phone } from './icons';
import { COPIES, Prices, rupees } from './slip';

type Data = { errand: Errand; calls: Call[] };
type Heard = { shopAudio?: string; audio: string | null; view: ShopView };

function verdict(c: Call): string {
  if (c.status === 'ringing') return 'Waiting for the shop to pick up';
  if (c.status === 'live') return 'On the call now';
  if (c.status === 'declined') return 'The shop did not take the call';
  if (c.outcome === 'over_limit') return `Will not go below ${rupees(c.price!)}`;
  if (c.outcome === 'not_firm') return 'Never gave a clear yes';
  if (c.outcome === 'refused') return 'Does not do this job';
  return 'Firm quote';
}

export function Board({ id }: { id: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [practising, setPractising] = useState(false);
  const [listening, setListening] = useState<string | null>(null);
  const [copied, setCopied] = useState('');
  const [booking, setBooking] = useState(false);
  const listenRef = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setData(await read<Data>(`/api/errand/${id}`));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);

  const settled = data !== null && data.calls.every((c) => c.status === 'done' || c.status === 'declined');
  useEffect(() => {
    void refresh();
    if (settled) return;
    const t = setInterval(() => document.visibilityState === 'visible' && void refresh(), 2500);
    return () => clearInterval(t);
  }, [refresh, settled]);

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

  if (!data)
    return (
      <main className="mx-auto max-w-6xl px-5 py-16">
        {error ? (
          <>
            <p role="alert" className="text-xl font-semibold">{error}</p>
            <Link href="/" className="btn btn-main mt-5">Start a new errand</Link>
          </>
        ) : (
          <p role="status" className="text-soft">Opening your slips</p>
        )}
      </main>
    );

  const { errand, calls } = data;
  const quotes = calls.filter((c) => c.outcome === 'quote').sort((a, b) => a.price! - b.price!);
  const best = quotes[0];
  const booked = calls.find((c) => c.id === errand.bookedCallId);
  const ringing = calls.filter((c) => c.status === 'ringing');
  const link = (c: Call) => `${location.origin}/c/${c.id}`;

  return (
    <>
      <header className="bg-serial text-white">
        <p className="mx-auto max-w-6xl px-5 py-3 text-xl font-semibold"><Link href="/">Molbhaav</Link></p>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div>
            <p className="text-soft">{errand.job[0].toUpperCase() + errand.job.slice(1)}, {errand.when}. Your private limit is {rupees(errand.limit)}.</p>
            <h1 aria-live="polite" className="mt-1 text-[28px] leading-tight font-semibold sm:text-[34px]">
              {booked
                ? `Booked ${booked.shop} for ${rupees(booked.price!)}, ${booked.time}`
                : best
                  ? `${settled ? 'Best price' : 'Best so far'}: ${rupees(best.price!)} from ${best.shop}`
                  : settled
                    ? 'No shop gave a firm price inside your limit'
                    : 'Getting your quotes'}
            </h1>
          </div>
          {booked ? (
            <Link href="/" className="btn btn-line">Start another errand</Link>
          ) : ringing.length === calls.length && !practising ? (
            <button className="btn btn-main" onClick={() => void practise(ringing)}>Hear a practice round, AI plays the shops</button>
          ) : best && (settled || !practising) ? (
            <button className="btn btn-yes" disabled={booking} onClick={() => void book(best)}>{booking ? 'Booking' : `Book ${best.shop} at ${rupees(best.price!)}`}</button>
          ) : settled && !best ? (
            <Link href="/" className="btn btn-main">Try again with a new limit</Link>
          ) : null}
        </div>
        {error && <p role="alert" className="mt-4 font-semibold text-serial">{error}</p>}

        <ul className="mt-8 grid items-start gap-6 lg:grid-cols-3">
          {calls.map((c, i) => {
            const lang = LANGUAGES[c.lang];
            const last = c.turns.at(-1);
            return (
              <li key={c.id} className="slip" style={{ '--copy': COPIES[i % 3] } as React.CSSProperties}>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-xl leading-tight font-semibold">{c.shop}</h2>
                  <p className="font-hand whitespace-nowrap text-serial">No. {i + 1}</p>
                </div>
                <p className="mb-3 text-sm text-soft">In {lang.name}{c.practice ? '. Practice, AI plays the shop' : ''}</p>
                <Prices bids={c.bids} final={c.status === 'done' ? c.price : null} />
                <p className={`chip mt-4 ${c.outcome === 'quote' ? 'text-yes' : c.status === 'done' || c.status === 'declined' ? 'text-serial' : ''}`}>{verdict(c)}</p>
                {c.outcome === 'quote' && <p className="font-hand text-[32px] leading-tight">{rupees(c.price!)}, {c.time}</p>}

                {c.status === 'ringing' && !practising && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <a className="btn btn-line" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${errand.job}, ${errand.when}. ${link(c)}`)}`}><Phone size={18} /> Send call on WhatsApp</a>
                    <button
                      className="btn btn-line"
                      onClick={async () => {
                        await navigator.clipboard.writeText(link(c));
                        setCopied(c.id);
                      }}
                    >
                      {copied === c.id ? 'Link copied' : 'Copy call link'}
                    </button>
                  </div>
                )}

                {c.status === 'live' && practising && (
                  <button className="btn btn-line mt-4" aria-pressed={listening === c.id} onClick={() => listenTo(listening === c.id ? null : c.id)}>
                    {listening === c.id ? 'Mute this call' : 'Listen to this call'}
                  </button>
                )}

                {last && (
                  <details className="mt-4 border-t border-rule pt-3" open={c.status === 'live'}>
                    <summary className="cursor-pointer font-semibold">What was said</summary>
                    <ol className={`mt-3 space-y-3 ${c.status === 'live' ? '' : 'max-h-80 overflow-y-auto pr-1'}`}>
                      {(c.status === 'live' ? c.turns.slice(-2) : c.turns).map((t, k) => (
                        <li key={k}>
                          <p className="text-sm font-semibold text-soft">{t.who === 'shop' ? c.shop : 'Our caller'}</p>
                          <p>{t.en}</p>
                          {c.lang !== 'en' && <p lang={lang.code} className="text-sm text-soft">{t.text}</p>}
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      </main>
    </>
  );
}
