'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { LANGUAGES } from '@/lib/languages';
import type { Call } from '@/lib/store';
import { stopSpeaker } from '../client';
import { agreed, over } from '../history';
import { Close, Muted, Play, Sound } from '../icons';
import { COPIES, rupees } from '../slip';
import { hear, tape, type Line } from './lines';
import { doing, Result } from './row';
import { callerName, Seal } from './seal';
import { hush, playLine, unlock } from './sound';
import type { Scale } from './stage';
import { Stitches } from './stitches';
import { Track } from './track';

type Props = {
  calls: Call[];
  open?: Call;
  hrefOf: (c: Call) => string;
  scale: Scale;
  limit: number;
  lines: Record<string, Line>;
  heard: string | null;
  onClose: () => void;
  onRetry: (c: Call) => void;
  children?: React.ReactNode;
};

/** Opens over the floor. The other calls go on underneath and stay one tap away. */
export function Listen({ calls, open, hrefOf, onClose, ...rest }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) box.current?.showModal();
    else box.current?.close();
  }, [open !== undefined]);
  return (
    <dialog
      ref={box}
      aria-labelledby="listening-to"
      className="sheet"
      style={{ '--copy': COPIES[open ? calls.indexOf(open) % 3 : 0] } as React.CSSProperties}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {open && (
        <>
          <button className="flex min-h-12 cursor-pointer items-center gap-2 px-4 font-semibold" onClick={onClose}><Close /> All {calls.length} calls</button>
          <nav aria-label="Calls" className="flex gap-1 px-2">
            {calls.map((c, i) => {
              const price = agreed(c) ? c.price : c.bids.findLast((b) => b.by === 'shop')?.price;
              return (
                <Link key={c.id} href={hrefOf(c)} replace scroll={false} aria-current={c.id === open.id ? 'page' : undefined} className="tab" style={{ '--copy': COPIES[i % 3] } as React.CSSProperties}>
                  <span className="block truncate font-semibold">{c.shop}</span>
                  <span className="flex flex-wrap items-baseline gap-x-2 text-sm">
                    {price && <span className="font-hand text-xl leading-6">{rupees(price)}</span>}
                    <span className={doing(c, rest.lines[c.id]).tone}>{doing(c, rest.lines[c.id]).text}</span>
                  </span>
                </Link>
              );
            })}
          </nav>
          <Conversation key={open.id} call={open} line={rest.lines[open.id]} {...rest} />
        </>
      )}
    </dialog>
  );
}

function Conversation({ call, line, scale, limit, heard, onRetry, children }: Omit<Props, 'calls' | 'open' | 'hrefOf' | 'onClose' | 'lines'> & { call: Call; line?: Line }) {
  const log = useRef<HTMLDivElement>(null);
  const now = useRef(call);
  const turnOff = useRef(() => {});
  const [playing, setPlaying] = useState<number | null>(null);
  const [error, setError] = useState('');
  const caller = callerName(call.lang);
  const running = line !== undefined && !line.error;
  const shopVoiced = call.practice;

  useEffect(() => {
    now.current = call;
  });
  useEffect(() => () => turnOff.current(), []);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [call.turns.length, call.status]);

  useEffect(() => {
    if (playing !== null) log.current?.querySelectorAll('li')[playing]?.scrollIntoView({ block: 'nearest' });
  }, [playing]);

  /** Speaks the call from a line on. On a call still going it waits for the next line. */
  async function replay(from: number, only = false) {
    turnOff.current();
    stopSpeaker();
    unlock();
    hear(call.id);
    setError('');
    let on = true;
    turnOff.current = () => {
      on = false;
      hush(call.id);
    };
    try {
      call: for (let k = from; on; k++) {
        while (on && k >= now.current.turns.length) {
          if (over(now.current)) break call;
          await new Promise((r) => setTimeout(r, 400));
        }
        if (!on) break;
        if (now.current.turns[k].who === 'shop' && !shopVoiced) continue;
        setPlaying(k);
        const audio = await tape(call.id, k);
        if (on) await playLine(call.id, audio);
        if (only) break;
      }
      // A later replay owns the marker now.
      if (!on) return;
    } catch (e) {
      setError((e as Error).message);
    }
    setPlaying(null);
  }
  const stop = () => {
    turnOff.current();
    setPlaying(null);
  };

  const speaker = line?.speaking ? (line.speaking === 'caller' ? caller : call.shop) : null;
  const spoken = running && line.speaking ? call.turns.length - 1 : playing;
  return (
    <div className="sheet-body">
      <div className="px-5 pt-4">
        <div className="flex items-center gap-3">
          <Seal lang={call.lang} sent={call.status !== 'ringing' || line !== undefined} />
          <div className="min-w-0">
            <h1 id="listening-to" className="truncate text-xl leading-6 font-semibold">{call.shop}</h1>
            <p className="text-sm text-soft">{caller}, AI caller, in {LANGUAGES[call.lang].name}.{call.practice ? ' AI plays the shop.' : ''}</p>
          </div>
        </div>
        <Track call={call} scale={scale} limit={limit} />
      </div>
      <div ref={log} role="log" aria-label="Conversation" tabIndex={0} className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {!call.turns.length && <p className="text-soft">{line ? `Waiting for ${call.shop} to pick up.` : 'The conversation shows here once the shop picks up.'}</p>}
        <ol className="space-y-3">
          {call.turns.map((t, k) => (
            <li key={k} className={t.who === 'caller' ? 'mine' : 'theirs border border-rule'}>
              <p className="flex items-center gap-2 text-sm opacity-85">
                {t.who === 'shop' ? call.shop : caller}
                {k === spoken && <><Sound size={16} /><span className="sr-only">speaking</span></>}
                {!running && k !== spoken && (t.who === 'caller' || shopVoiced) && (
                  <button className="-my-3 -mr-3 grid size-11 cursor-pointer place-items-center" aria-label={`Hear this line from ${t.who === 'shop' ? call.shop : caller}`} onClick={() => void replay(k, true)}><Play size={15} /></button>
                )}
              </p>
              <p>{t.en}</p>
              {call.lang !== 'en' && <p lang={LANGUAGES[call.lang].code} className="mt-1 text-[15px] opacity-85">{t.text}</p>}
            </li>
          ))}
        </ol>
        {over(call) && <div className="mt-5 border-t border-rule pt-4"><Result call={call} /></div>}
        {(children || line?.error) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {line?.error && <p role="alert" className="w-full font-semibold text-serial">{line.error}</p>}
            {line?.error && <button className="btn btn-main" onClick={() => onRetry(call)}>Try this shop again</button>}
            {children}
          </div>
        )}
        {error && <p role="alert" className="mt-4 font-semibold text-serial">{error}</p>}
      </div>
      {running ? (
        <div className="sheet-cloth">
          <button className="round-btn bg-white text-serial" aria-label="Sound" aria-pressed={heard === call.id} onClick={() => hear(heard === call.id ? null : call.id)}>{heard === call.id ? <Sound /> : <Muted />}</button>
          <p className="max-w-[62%] truncate font-semibold">{speaker ? `${speaker} is speaking` : call.status === 'ringing' ? 'Ringing' : `Waiting for ${call.shop}`}</p>
          {heard === call.id && <Stitches />}
        </div>
      ) : (
        call.turns.length > 0 && (
          <div className="sheet-cloth">
            <button className="btn bg-white text-serial" onClick={() => (playing === null ? void replay(call.status === 'live' ? call.turns.length - 1 : 0) : stop())}>
              {playing === null ? <Play size={18} /> : <Muted size={18} />}
              {playing !== null ? 'Stop' : shopVoiced ? 'Hear the call' : 'Hear our side'}
            </button>
            {playing !== null ? <Stitches /> : !shopVoiced && <p className="text-sm">The shop's voice is not kept.</p>}
          </div>
        )
      )}
    </div>
  );
}
