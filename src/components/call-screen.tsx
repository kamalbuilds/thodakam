'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ShopView } from '@/lib/api';
import { LANGUAGES } from '@/lib/languages';
import { SHOP_TEXT } from '@/lib/shop-text';
import { audioForm, play, post, read, unlockSpeaker } from './client';
import { Mic, Phone } from './icons';
import { rupees } from './slip';
import { useRecorder } from './use-recorder';

type Heard = { audio: string | null; view: ShopView };

export function CallScreen({ id }: { id: string }) {
  const [view, setView] = useState<ShopView | null>(null);
  const [phase, setPhase] = useState<'idle' | 'working' | 'speaking'>('idle');
  const [error, setError] = useState('');
  const [typed, setTyped] = useState('');
  const confirming = useRef(false);

  const load = useCallback(() => read<ShopView>(`/api/call/${id}`).then(setView, (e: Error) => setError(e.message)), [id]);
  useEffect(() => void load(), [load]);

  const mic = useRecorder((audio) => {
    if (audio) void send(audioForm(audio));
  });
  const listen = () => mic.start().catch(() => setError(view ? SHOP_TEXT[view.lang].mic : ''));

  async function turn(request: Promise<Heard>) {
    setPhase('working');
    setError('');
    try {
      const r = await request;
      setView(r.view);
      setPhase('speaking');
      await play(r.audio);
      setPhase('idle');
      if (r.view.status === 'live') await listen();
    } catch (e) {
      setError((e as Error).message);
      setPhase('idle');
      void load();
    }
  }
  const send = (body: object | FormData) => turn(post<Heard>(`/api/call/${id}/reply`, body));

  const waiting = view?.status === 'done' && view.outcome === 'quote' && !view.confirmed && !view.taken;
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => document.visibilityState === 'visible' && void load(), 3000);
    return () => clearInterval(t);
  }, [waiting, load]);

  useEffect(() => {
    if (!view?.booked || view.confirmed || view.practice || confirming.current) return;
    confirming.current = true;
    void post<Heard>(`/api/call/${id}/confirm`).then(async (r) => {
      setView(r.view);
      await play(r.audio);
    }, () => void (confirming.current = false));
  }, [view, id]);

  if (!view)
    return (
      <main className="grid min-h-dvh place-items-center bg-ink px-6 text-center text-xl text-white">
        <p role="status">{error || '…'}</p>
      </main>
    );

  const t = SHOP_TEXT[view.lang];
  const last = view.turns.at(-1);
  const status = mic.recording ? t.yourTurn : phase === 'working' ? t.wait : phase === 'speaking' ? t.speaking : '';

  return (
    <main lang={LANGUAGES[view.lang].code} className="flex min-h-dvh flex-col bg-ink px-6 py-10 text-white">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <p className="text-lg text-white/80">{view.shop}</p>
        <h1 className="mt-2 text-[30px] leading-tight font-semibold">{t.incoming}</h1>

        {view.status === 'ringing' && (
          <div className="mt-auto">
            <p className="mb-6 text-white/80">{t.privacy}</p>
            <div className="grid grid-cols-2 gap-4">
              <button
                className="btn min-h-20 flex-col bg-serial text-lg text-white"
                onClick={() => void post<Heard>(`/api/call/${id}/answer`, { decline: true }).then((r) => setView(r.view), (e: Error) => setError(e.message))}
              >
                <Phone size={28} down /> {t.decline}
              </button>
              <button
                className="btn btn-yes min-h-20 flex-col text-lg"
                disabled={phase !== 'idle'}
                onClick={() => {
                  unlockSpeaker();
                  void turn(post<Heard>(`/api/call/${id}/answer`));
                }}
              >
                <Phone size={28} /> {phase === 'idle' ? t.answer : t.wait}
              </button>
            </div>
          </div>
        )}

        {view.status === 'live' && (
          <>
            <p className="mt-8 text-[22px] leading-snug">{last?.who === 'caller' ? last.text : ''}</p>
            <div className="mt-auto pt-10">
              <p role="status" className="min-h-8 text-xl font-semibold">{status}</p>
              {mic.recording ? (
                <div className="mt-3 h-3 overflow-hidden rounded-full bg-white/20" aria-hidden="true">
                  <div className="h-full origin-left bg-white" style={{ transform: `scaleX(${Math.max(0.04, mic.level)})` }} />
                </div>
              ) : (
                phase === 'idle' && (
                  <button className="btn btn-yes mt-3 min-h-16 w-full text-lg" onClick={() => void listen()}><Mic /> {t.again}</button>
                )
              )}
              <form
                className="mt-6 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const text = typed.trim();
                  if (!text) return;
                  setTyped('');
                  void send({ text });
                }}
              >
                <input className="field min-w-0" aria-label={t.type} placeholder={t.type} value={typed} maxLength={500} disabled={phase !== 'idle'} onFocus={mic.cancel} onChange={(e) => setTyped(e.target.value)} />
                <button className="btn bg-white text-ink" disabled={phase !== 'idle' || !typed.trim()}>{t.send}</button>
              </form>
            </div>
          </>
        )}

        {(view.status === 'done' || view.status === 'declined') && (
          <div className="mt-10" role="status">
            {view.outcome === 'quote' && <p className="font-hand text-[44px] leading-tight">{rupees(view.price!)}</p>}
            {view.outcome === 'quote' && <p className="text-xl">{view.time}</p>}
            <p className="mt-6 text-xl">{view.outcome !== 'quote' ? t.ended : view.booked ? t.booked : view.taken ? t.taken : t.waiting}</p>
            {view.outcome === 'quote' && (
              <div className="mt-8 grid gap-3">
                <a className="btn min-h-14 bg-white text-lg text-ink" href={`https://wa.me/?text=${encodeURIComponent(`${t.qTitle}: ${view.shop}, ${rupees(view.price!)}\n${location.origin}/q/${view.id}`)}`} target="_blank" rel="noreferrer">{t.qShare}</a>
                <a className="btn min-h-14 border-[1.5px] border-white text-lg" href={`/q/${view.id}`} target="_blank" rel="noreferrer">{t.qOpen}</a>
              </div>
            )}
          </div>
        )}
        {error && <p role="alert" className="mt-5 rounded-ui bg-white p-3 font-semibold text-serial">{error}</p>}
      </div>
    </main>
  );
}
