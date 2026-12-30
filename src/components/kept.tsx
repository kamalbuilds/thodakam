'use client';
import { useState } from 'react';
import { againPath, reminder, verdict, verdictLine } from '@/lib/quote';
import type { Call, Check, Errand } from '@/lib/store';
import { post } from './client';

function remind(errand: Errand, call: Call, months: number) {
  const ics = reminder(`Call ${call.shop} again: ${errand.job}`, location.origin + againPath(errand, call), months);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = 'thoda-kam-reminder.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** After a booking: did they come, and what did you pay. */
export function Kept({ errand, call, onSaved }: { errand: Errand; call: Call; onSaved: () => void }) {
  const [saved, setSaved] = useState<Check | null>(null);
  const [editing, setEditing] = useState(false);
  const [came, setCame] = useState<boolean | null>(null);
  const [paid, setPaid] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const kept = saved ?? errand.kept;
  if (errand.bookedCallId !== call.id) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await post<{ kept: Check }>(`/api/errand/${errand.id}/check`, { came, paid: came ? Number(paid) : null });
      setSaved(r.kept);
      setEditing(false);
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  if (kept && !editing) {
    const v = verdict(call.price!, kept);
    return (
      <div className="rounded-ui bg-white p-4">
        <p role="status" className={`font-semibold ${v === 'kept' ? 'text-yes' : v === 'unpriced' ? '' : 'text-serial'}`}>{verdictLine(call.shop, call.price!, kept)}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a className="btn btn-main" href={againPath(errand, call)}>Same again</a>
          <button
            type="button"
            className="btn btn-line"
            onClick={() => {
              setCame(kept.came);
              setPaid(kept.paid === null ? '' : String(kept.paid));
              setEditing(true);
            }}
          >
            Change answer
          </button>
        </div>
        <div role="group" aria-label="Remind me to call again" className="mt-3 border-t border-rule pt-3">
          <p className="text-sm text-soft">Remind me to call again in</p>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {[1, 3, 6].map((m) => (
              <button key={m} type="button" className="btn btn-line px-2" onClick={() => remind(errand, call, m)}>{m} {m === 1 ? 'month' : 'months'}</button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <form className="rounded-ui bg-white p-4" onSubmit={save}>
      <fieldset>
        <legend className="font-semibold">Did {call.shop} come?</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {([['Yes', true], ['No', false]] as const).map(([label, v]) => (
            <button key={label} type="button" className={`btn ${came === v ? 'btn-main' : 'btn-line'}`} aria-pressed={came === v} onClick={() => setCame(v)}>{label}</button>
          ))}
        </div>
      </fieldset>
      {came && (
        <label className="mt-3 block font-semibold">
          What did you pay, in rupees?
          <input className="field mt-1 font-normal" inputMode="numeric" maxLength={6} value={paid} required onChange={(e) => setPaid(e.target.value.replace(/\D/g, ''))} />
        </label>
      )}
      <button className="btn btn-yes mt-3 w-full" disabled={busy || came === null || (came && !paid)}>{busy ? 'Saving' : 'Save'}</button>
      {error && <p role="alert" className="mt-2 font-semibold text-serial">{error}</p>}
    </form>
  );
}
