import Link from 'next/link';
import { LANGUAGES } from '@/lib/languages';
import type { Call } from '@/lib/store';
import { timeNow } from '@/lib/tell';
import { agreed, over, reason, stamp, unsure, upper } from '../history';
import { Muted } from '../icons';
import { COPIES } from '../slip';
import { hear, type Line } from './lines';
import { callerName, Seal } from './seal';
import type { Scale } from './stage';
import { Stitches } from './stitches';
import { Track } from './track';

/** What this line is doing now. Only a call this window runs can ring, drop or be on hold. */
export function doing(c: Call, line?: Line): { text: string; tone: string } {
  if (line?.error) return { text: 'Line dropped', tone: 'text-serial' };
  if (line && c.status === 'ringing') return { text: 'Ringing', tone: 'text-ink' };
  if (!line && c.practice && c.status === 'live') return { text: 'On hold', tone: 'text-ink' };
  if (c.status === 'ringing') return { text: 'Not picked up yet', tone: 'text-soft' };
  return stamp(c);
}

/** What the shop settled on, in full. */
export function Result({ call: c }: { call: Call }) {
  return (
    <>
      <p className="text-lg leading-snug font-semibold">{agreed(c) ? `Comes ${timeNow(c.time!, c.agreedAt)}` : `${reason(c)}${c.time ? `. Could come ${c.time}` : ''}`}</p>
      {!!c.notes?.length && <ul className="mt-1 list-disc space-y-0.5 pl-5">{c.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
      {c.sure !== undefined && (agreed(c) || (c.outcome === 'not_firm' && unsure(c))) && (
        <p className="mt-2 text-sm text-soft">Sure it was a real yes: {Math.round(c.sure * 100)}%. I need 80%.</p>
      )}
    </>
  );
}

/** One shop's line in the bill book. The whole line opens the call. */
export function Row({ call: c, n, href, scale, limit, line, heard, whole, onRetry, children }: {
  call: Call;
  n: number;
  href: string;
  scale: Scale;
  limit: number;
  line?: Line;
  heard: boolean;
  /** Every call is over, so there is room for all the shop said. */
  whole: boolean;
  onRetry: () => void;
  children?: React.ReactNode;
}) {
  const mark = doing(c, line);
  const caller = callerName(c.lang);
  const last = c.turns.at(-1);
  const sent = line !== undefined || c.status !== 'ringing';
  const at = line?.error ? 'was cut off' : over(c) ? 'called' : c.status === 'live' ? (line || !c.practice ? 'is on the line' : 'is on hold') : line ? 'is calling' : 'will call';
  // The shop's name is the link and covers the whole line; this only says so.
  const listenIn = <span aria-hidden="true" className="text-sm underline underline-offset-4">{c.status === 'live' && !(line?.error || mark.text === 'On hold') ? 'Listen in' : 'Open the call'}</span>;
  return (
    <li className="slip line" style={{ '--copy': COPIES[n % 3] } as React.CSSProperties}>
      <div className="flex items-start gap-3">
        <Seal lang={c.lang} sent={sent} ringing={!!line && !line.error && c.status === 'ringing'} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg leading-6 font-semibold"><Link href={href} scroll={false} className="line-link">{c.shop}</Link></h2>
          <p className="truncate text-sm text-soft">{caller} {at}, in {LANGUAGES[c.lang].name}</p>
        </div>
        <div className="shrink-0 text-right xl:hidden">
          <State mark={mark} done={over(c)} />
          {c.status === 'live' && listenIn}
        </div>
      </div>
      <div className={sent ? '' : 'max-xl:hidden'}><Track call={c} scale={scale} limit={limit} /></div>
      <div className="min-w-0">
        <div className="mb-2 hidden items-baseline justify-between xl:flex"><State mark={mark} done={over(c)} />{sent && listenIn}</div>
        {line?.error ? (
          <p role="alert" className="font-semibold text-serial">{line.error}</p>
        ) : over(c) ? (
          <>
            {whole ? <Result call={c} /> : <p className="truncate font-semibold">{agreed(c) ? `Comes ${c.time}` : reason(c)}</p>}
            <p className="mt-1 xl:hidden">{listenIn}</p>
          </>
        ) : last ? (
          <p className={`said ${line?.speaking ? 'said-now' : ''}`}>
            <span className="font-semibold">{last.who === 'caller' ? caller : c.shop} {line?.speaking ? 'is saying' : 'said'}:</span> {last.en}
          </p>
        ) : line ? (
          <p className="said">Waiting for {c.shop} to pick up</p>
        ) : null}
        <div className="relative z-10 mt-3 flex flex-wrap gap-2 empty:hidden">
          {line?.error && <button className="btn btn-main" onClick={onRetry}>Try this shop again</button>}
          {children}
        </div>
      </div>
      {heard && line && !line.error && (
        <div className="line-cloth">
          <span className="text-sm font-semibold">You hear this call</span>
          <Stitches />
          <button className="grid size-11 cursor-pointer place-items-center" aria-label="Mute" onClick={() => hear(null)}><Muted /></button>
        </div>
      )}
    </li>
  );
}

const State = ({ mark, done }: { mark: { text: string; tone: string }; done: boolean }) => (
  <p key={mark.text} className={`${done ? 'stamp' : 'text-sm font-semibold'} ${mark.tone}`}>{upper(mark.text)}</p>
);
