'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { LANGUAGES, type Lang } from '@/lib/languages';
import { audioForm, post } from './client';
import { Mic } from './icons';
import { useRecorder } from './use-recorder';

type Draft = { said: string; job: string; when: string; limit: number | null };
const EXAMPLE = 'AC ठंडा नहीं कर रहा। कल सुबह मिस्त्री चाहिए, 800 से ज़्यादा नहीं दूँगा।';

export function ErrandForm() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<'draft' | 'create' | null>(null);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<{ job: string; when: string; limit: string } | null>(null);
  const [shops, setShops] = useState<{ name: string; lang: Lang }[]>([
    { name: '', lang: 'hi' },
    { name: '', lang: 'kn' },
    { name: '', lang: 'ta' },
  ]);

  async function understand(body: object | FormData) {
    setBusy('draft');
    setError('');
    try {
      const d = await post<Draft>('/api/draft', body);
      setText(d.said);
      setDraft({ job: d.job, when: d.when, limit: d.limit ? String(d.limit) : '' });
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(null);
  }

  const mic = useRecorder((audio) => (audio ? understand(audioForm(audio)) : setError('I could not hear anything. Try again, or type it.')));

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy('create');
    setError('');
    try {
      const { id } = await post<{ id: string }>('/api/errand', { ...draft, limit: Number(draft.limit), shops });
      router.push(`/e/${id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  }

  return (
    <div className="mt-7 max-w-2xl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) void understand({ text });
        }}
      >
        <label htmlFor="need" className="font-semibold">What do you need done?</label>
        <textarea
          id="need"
          className="field mt-2 min-h-28 resize-y text-lg"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={EXAMPLE}
          maxLength={500}
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className={`btn ${mic.recording ? 'btn-yes' : draft ? 'btn-line' : 'btn-main'}`}
            disabled={busy !== null}
            onClick={() => {
              setError('');
              if (mic.recording) mic.stop();
              else mic.start().catch(() => setError('The microphone is blocked. Allow it in your browser, or type instead.'));
            }}
          >
            <Mic /> {mic.recording ? 'Listening. Tap when done' : 'Speak'}
          </button>
          {text.trim() ? (
            <button className="btn btn-line" disabled={busy !== null || mic.recording}>{draft ? 'Read it again' : 'Use this text'}</button>
          ) : (
            <button type="button" className="btn btn-line" disabled={busy !== null || mic.recording} onClick={() => void understand({ text: EXAMPLE })}>Try the example</button>
          )}
          <span role="status" className="text-soft">{busy === 'draft' ? 'Understanding what you said' : ''}</span>
        </div>
      </form>

      {error && <p role="alert" className="mt-4 font-semibold text-serial">{error}</p>}

      {draft && (
        <form onSubmit={create} className="mt-8 border-t border-rule pt-6">
          <h2 className="text-xl font-semibold">Check it before we call</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className="font-semibold">The shop should</span>
              <input className="field mt-1" required maxLength={160} value={draft.job} onChange={(e) => setDraft({ ...draft, job: e.target.value })} />
            </label>
            <label>
              <span className="font-semibold">When</span>
              <input className="field mt-1" required maxLength={80} value={draft.when} onChange={(e) => setDraft({ ...draft, when: e.target.value })} />
            </label>
            <label>
              <span className="font-semibold">Most you will pay (₹)</span>
              <input
                className="field mt-1 tabular-nums"
                required
                type="number"
                inputMode="numeric"
                min={20}
                max={1000000}
                value={draft.limit}
                onChange={(e) => setDraft({ ...draft, limit: e.target.value })}
                aria-describedby="limit-note"
              />
              <span id="limit-note" className="mt-1 block text-sm text-soft">Kept private. Shops only hear our offers.</span>
            </label>
          </div>

          <fieldset className="mt-6">
            <legend className="font-semibold">Shops and the language they speak</legend>
            {shops.map((s, i) => (
              <div key={i} className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,11rem)] gap-2">
                <input
                  className="field"
                  aria-label={`Shop ${i + 1} name`}
                  placeholder={`Shop ${i + 1} name`}
                  maxLength={60}
                  value={s.name}
                  onChange={(e) => setShops(shops.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                />
                <select
                  className="field"
                  aria-label={`Shop ${i + 1} language`}
                  value={s.lang}
                  onChange={(e) => setShops(shops.map((x, j) => (j === i ? { ...x, lang: e.target.value as Lang } : x)))}
                >
                  {Object.entries(LANGUAGES).map(([k, l]) => (
                    <option key={k} value={k}>{l.native === l.name ? l.name : `${l.native} ${l.name}`}</option>
                  ))}
                </select>
              </div>
            ))}
          </fieldset>
          <button className="btn btn-main mt-6 w-full sm:w-auto" disabled={busy !== null}>{busy === 'create' ? 'Getting the lines ready' : 'Get my three quotes'}</button>
        </form>
      )}
    </div>
  );
}
