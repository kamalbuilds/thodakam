'use client';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { LANGUAGES, type Lang } from '@/lib/languages';
import { post } from './client';
import { Composer } from './composer';
import { COPIES } from './slip';

type Draft = { said: string; job: string; when: string; limit: number | null };
type Shop = { name: string; lang: Lang };
const EXAMPLES: { text: string; lang: string; en: string; shops: Shop[] }[] = [
  {
    text: 'AC ठंडा नहीं कर रहा। कल सुबह मिस्त्री चाहिए, 800 से ज़्यादा नहीं दूँगा।',
    lang: 'hi',
    en: 'AC not cooling, tomorrow morning, up to ₹800',
    shops: [{ name: 'Sharma Cooling', lang: 'hi' }, { name: 'Sri Lakshmi AC', lang: 'kn' }, { name: 'Murugan Electricals', lang: 'ta' }],
  },
  {
    text: 'குழாய் ஒழுகுது. இன்னைக்கு சாயங்காலம் பிளம்பர் வேணும், 500 ரூபாய்க்குள்ள.',
    lang: 'ta',
    en: 'Leaking tap, this evening, under ₹500',
    shops: [{ name: 'Anna Pipe Works', lang: 'ta' }, { name: 'Ravi Plumbing', lang: 'te' }, { name: 'Singh Sanitary', lang: 'pa' }],
  },
  {
    text: 'My sofa needs a deep clean this Saturday. I can pay up to 1500.',
    lang: 'en',
    en: 'Sofa cleaning, Saturday, up to ₹1,500',
    shops: [{ name: 'Didi Cleaners', lang: 'bn' }, { name: 'Patil Home Care', lang: 'mr' }, { name: 'Shine Kochi', lang: 'ml' }],
  },
];

export function NewErrand() {
  const router = useRouter();
  const [said, setSaid] = useState<string[]>([]);
  const [busy, setBusy] = useState<'draft' | 'create' | null>(null);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<{ job: string; when: string; limit: string } | null>(null);
  const [shops, setShops] = useState<Shop[]>([{ name: '', lang: 'hi' }, { name: '', lang: 'kn' }, { name: '', lang: 'ta' }]);
  const card = useRef<HTMLFormElement>(null);

  async function understand(body: FormData | { text: string }) {
    setBusy('draft');
    setError('');
    const before = said.join('\n');
    if (!(body instanceof FormData)) setSaid([...said, body.text]);
    else body.set('before', before);
    try {
      const d = await post<Draft>('/api/draft', body instanceof FormData ? body : { ...body, before });
      setSaid(before ? [...said, d.said] : [d.said]);
      setDraft({ job: d.job, when: d.when, limit: d.limit ? String(d.limit) : (draft?.limit ?? '') });
      requestAnimationFrame(() => card.current?.scrollIntoView({ block: 'nearest' }));
    } catch (e) {
      setError((e as Error).message);
      setSaid(said);
    }
    setBusy(null);
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy('create');
    setError('');
    try {
      const { id } = await post<{ id: string }>('/api/errand', { ...draft, said: said.join('\n'), limit: Number(draft.limit), shops });
      router.push(`/e/${id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  }

  const problem = error && <p role="alert" className="mt-3 font-semibold text-serial">{error}</p>;

  if (!said.length)
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-56px)] max-w-3xl flex-col justify-center px-5 py-10 lg:min-h-dvh">
        <h1 className="text-[36px] leading-[1.05] font-semibold text-balance sm:text-[52px]">What have you been putting off?</h1>
        <p className="mt-3 mb-7 max-w-[52ch] text-lg text-soft">Say it in English, Hindi or nine more Indian languages. I call three shops, bargain in theirs, and tell you who agreed, for how much and when they can come.</p>
        <Composer big label="What do you need done?" hint="Like: the AC is not cooling, tomorrow morning, up to ₹800" busy={busy !== null} onSend={(b) => void understand(b)} onError={setError} />
        {busy === 'draft' && <p role="status" className="mt-3 text-soft">Listening to what you said</p>}
        {problem}
        <p className="mt-10 font-semibold">Or start with one of these</p>
        <ul className="mt-3 grid gap-4 sm:grid-cols-3">
          {EXAMPLES.map((x, i) => (
            <li key={x.en} className="flex">
              <button
                className="slip lift flex w-full cursor-pointer flex-col text-left disabled:cursor-default"
                style={{ '--copy': COPIES[i] } as React.CSSProperties}
                disabled={busy !== null}
                onClick={() => {
                  setShops(x.shops);
                  void understand({ text: x.text });
                }}
              >
                <span lang={x.lang} className="block leading-snug font-semibold">{x.text}</span>
                {x.lang !== 'en' && <span className="mt-2 block text-sm text-soft">{x.en}</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-56px)] max-w-3xl flex-col px-5 lg:min-h-dvh">
      <div className="flex-1 py-8">
        <ol className="space-y-2">
          {said.map((s, i) => <li key={i} className="mine">{s}</li>)}
        </ol>
        <p role="status" className="mt-7 text-xl font-semibold">
          {busy === 'draft' ? 'Working out what to ask the shops' : draft && !draft.limit ? 'What is the most you will pay? The shops never hear it.' : 'This is what I will ask for. Fix anything that is wrong.'}
        </p>
        {problem}
        {draft && (
          <form ref={card} onSubmit={create} className="slip mt-4 scroll-mb-28" style={{ '--copy': COPIES[0] } as React.CSSProperties}>
            <div className="grid gap-4 sm:grid-cols-2">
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
                <input className="field mt-1 tabular-nums" required type="number" inputMode="numeric" min={20} max={1000000} value={draft.limit} onChange={(e) => setDraft({ ...draft, limit: e.target.value })} aria-describedby="limit-note" />
                <span id="limit-note" className="mt-1 block text-sm text-soft">Kept private. Shops only hear our offers.</span>
              </label>
            </div>
            <fieldset className="mt-5">
              <legend className="font-semibold">Shops to call, and the language they speak</legend>
              {shops.map((s, i) => (
                <div key={i} className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,11rem)] gap-2">
                  <input className="field" aria-label={`Shop ${i + 1} name`} placeholder={`Shop ${i + 1} name`} maxLength={60} value={s.name} onChange={(e) => setShops(shops.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                  <select className="field" aria-label={`Shop ${i + 1} language`} value={s.lang} onChange={(e) => setShops(shops.map((x, j) => (j === i ? { ...x, lang: e.target.value as Lang } : x)))}>
                    {Object.entries(LANGUAGES).map(([k, l]) => <option key={k} value={k}>{l.native === l.name ? l.name : `${l.native} ${l.name}`}</option>)}
                  </select>
                </div>
              ))}
            </fieldset>
            <button className="btn btn-main mt-5 w-full sm:w-auto" disabled={busy !== null}>{busy === 'create' ? 'Getting the lines ready' : 'Yes, call these shops'}</button>
          </form>
        )}
      </div>
      <div className="dock"><Composer label="Change something" hint="Make it 900 at most" busy={busy !== null} onSend={(b) => void understand(b)} onError={setError} /></div>
    </div>
  );
}
