'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { CUSTOMER_TEXT, guessLang } from '@/lib/customer-text';
import { isLang, LANGUAGES, type Lang } from '@/lib/languages';
import { post } from './client';
import { Composer } from './composer';
import { COPIES } from './slip';

type Draft = { said: string; job: string; when: string; limit: number | null; lang: Lang; jobRead: string; whenRead: string };
type Card = { job: string; when: string; limit: string; heard: number | null; lang: Lang; read: { lang: Lang; job: string; when: string } | null };
type Shop = { name: string; lang: Lang };
const EXAMPLES: { text: string; lang: Lang; caption: 'ex1' | 'ex2' | 'ex3'; shops: Shop[] }[] = [
  {
    text: 'गीज़र से पानी गरम नहीं हो रहा। आज शाम को कोई आ जाए, 600 से ज़्यादा नहीं दूँगा।',
    lang: 'hi',
    caption: 'ex1',
    shops: [{ name: 'Gupta Electricals', lang: 'hi' }, { name: 'Sri Balaji Appliances', lang: 'te' }, { name: 'Selvam Services', lang: 'ta' }],
  },
  {
    text: 'அம்மாவுக்கு வீட்லயே ரத்தப் பரிசோதனை பண்ணணும். நாளைக்குக் காலையில வரணும், 900 ரூபாய்க்குள்ள.',
    lang: 'ta',
    caption: 'ex2',
    shops: [{ name: 'Kumar Diagnostics', lang: 'ta' }, { name: 'Sai Home Lab', lang: 'kn' }, { name: 'City Path Lab', lang: 'ml' }],
  },
  {
    text: 'দুটো 20 লিটারের জলের জার আজই দিয়ে যেতে হবে, 160 টাকার বেশি দেব না।',
    lang: 'bn',
    caption: 'ex3',
    shops: [{ name: 'Maa Tara Water', lang: 'bn' }, { name: 'Sharma Water Supply', lang: 'hi' }, { name: 'Jal Seva', lang: 'od' }],
  },
];

const KEY = 'lang';
const chosenLang = (): Lang | null => {
  try {
    const v = localStorage.getItem(KEY);
    return isLang(v) ? v : null;
  } catch {
    return null;
  }
};

export function NewErrand() {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>('en');
  const [said, setSaid] = useState<string[]>([]);
  const [busy, setBusy] = useState<'draft' | 'create' | null>(null);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<Card | null>(null);
  const [shops, setShops] = useState<Shop[]>([{ name: '', lang: 'hi' }, { name: '', lang: 'kn' }, { name: '', lang: 'ta' }]);
  const [prefill, setPrefill] = useState('');
  const card = useRef<HTMLFormElement>(null);
  const t = CUSTOMER_TEXT[lang];
  const code = LANGUAGES[lang].code;

  // The browser's choices are read after the first paint, so server and client render the same page.
  useEffect(() => {
    setLang(chosenLang() ?? guessLang(navigator.language));
    // A link may carry a request. It is untrusted text: capped, shown in the box and never sent by itself.
    const q = new URLSearchParams(location.search);
    const say = q.get('say')?.trim().slice(0, 500);
    const name = q.get('shop')?.trim().slice(0, 60);
    const speaks = q.get('lang');
    if (say) setPrefill(say);
    if (name || isLang(speaks)) setShops((all) => all.map((s, i) => (i ? s : { name: name || s.name, lang: isLang(speaks) ? speaks : s.lang })));
  }, []);

  function pick(next: Lang) {
    setLang(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {}
  }

  async function understand(body: FormData | { text: string }, example = false) {
    setBusy('draft');
    setError('');
    const before = said.join('\n');
    if (!(body instanceof FormData)) setSaid([...said, body.text]);
    else body.set('before', before);
    // A language the person picked, or is already reading, stays. Otherwise the screen follows what they speak.
    const ui = chosenLang() || draft || example ? lang : null;
    try {
      const d = await post<Draft>(`/api/draft${ui ? `?ui=${ui}` : ''}`, body instanceof FormData ? body : { ...body, before });
      const readIn = ui ?? d.lang;
      if (!ui) setLang(d.lang);
      setSaid(before ? [...said, d.said] : [d.said]);
      setDraft({
        job: d.job,
        when: d.when,
        // A limit typed into the card stays until a different one is said.
        limit: d.limit && d.limit !== draft?.heard ? String(d.limit) : (draft?.limit ?? ''),
        heard: d.limit ?? draft?.heard ?? null,
        lang: draft?.lang ?? (example ? lang : d.lang),
        read: readIn !== 'en' && d.jobRead && d.whenRead ? { lang: readIn, job: d.jobRead, when: d.whenRead } : null,
      });
      requestAnimationFrame(() => card.current?.scrollIntoView({ block: 'nearest' }));
    } catch (e) {
      // Server messages are in English.
      setError(lang === 'en' ? (e as Error).message : t.error);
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
      const { id } = await post<{ id: string }>('/api/errand', { job: draft.job, when: draft.when, lang: draft.lang, said: said.join('\n'), limit: Number(draft.limit), shops });
      router.push(`/e/${id}`);
    } catch (err) {
      setError(lang === 'en' ? (err as Error).message : t.error);
      setBusy(null);
    }
  }

  const problem = error && <p role="alert" className="mt-3 font-semibold text-serial">{error}</p>;
  const words = { speak: t.speak, stop: t.done, send: t.send, listening: t.listening, unheard: t.unheard, noMic: t.noMic };
  const read = draft?.read?.lang === lang ? draft.read : null;

  if (!said.length)
    return (
      <div lang={code} className="mx-auto flex min-h-[calc(100dvh-56px)] max-w-3xl flex-col justify-center px-5 py-8 lg:min-h-dvh">
        <label className="mb-5 flex items-center gap-2 self-end">
          <span className="text-sm text-soft">{t.language}</span>
          <select className="field w-auto" value={lang} onChange={(e) => pick(e.target.value as Lang)}>
            {Object.entries(LANGUAGES).map(([k, l]) => <option key={k} value={k} lang={l.code}>{l.native}</option>)}
          </select>
        </label>
        <h1 className="text-[32px] leading-[1.15] font-semibold text-balance sm:text-[48px]">{t.title}</h1>
        <p className="mt-3 mb-6 max-w-[52ch] text-lg text-soft">{t.promise}</p>
        <Composer big label={t.typeLabel} hint={t.hint} words={words} initial={prefill} busy={busy !== null} onSend={(b) => void understand(b)} onError={setError} />
        {busy === 'draft' && <p role="status" className="mt-3 text-soft">{t.hearing}</p>}
        {problem}
        <p className="mt-9 font-semibold">{t.examples}</p>
        <ul className="mt-3 grid gap-4 sm:grid-cols-3">
          {EXAMPLES.map((x, i) => (
            <li key={x.caption} className="flex">
              <button
                className="slip lift flex w-full cursor-pointer flex-col text-left disabled:cursor-default"
                style={{ '--copy': COPIES[i] } as React.CSSProperties}
                disabled={busy !== null}
                onClick={() => {
                  setShops(x.shops);
                  void understand({ text: x.text }, true);
                }}
              >
                <span className="block leading-snug font-semibold">{t[x.caption]}</span>
                {x.lang !== lang && <span lang={LANGUAGES[x.lang].code} className="mt-2 block text-sm text-soft">{x.text}</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );

  return (
    <div lang={code} className="mx-auto flex min-h-[calc(100dvh-56px)] max-w-3xl flex-col px-5 lg:min-h-dvh">
      <div className="flex-1 py-8">
        <ol className="space-y-2">
          {said.map((s, i) => <li key={i} lang="" className="mine">{s}</li>)}
        </ol>
        <p role="status" className="mt-7 text-xl font-semibold">
          {busy === 'draft' ? t.working : draft && !draft.limit ? t.needLimit : draft ? t.check : ''}
        </p>
        {problem}
        {draft && (
          <form ref={card} onSubmit={create} className="slip mt-4 scroll-mb-28" style={{ '--copy': COPIES[0] } as React.CSSProperties}>
            <div className="grid gap-4 sm:grid-cols-2">
              {read ? (
                <dl className="space-y-3 sm:col-span-2">
                  <div>
                    <dt className="text-sm text-soft">{t.job}</dt>
                    <dd className="text-xl font-semibold">{read.job}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-soft">{t.when}</dt>
                    <dd className="text-xl font-semibold">{read.when}</dd>
                  </div>
                </dl>
              ) : (
                <>
                  <label className="sm:col-span-2">
                    <span className="font-semibold">{t.job}</span>
                    <input lang="en" className="field mt-1" required maxLength={160} value={draft.job} onChange={(e) => setDraft({ ...draft, job: e.target.value })} />
                  </label>
                  <label>
                    <span className="font-semibold">{t.when}</span>
                    <input lang="en" className="field mt-1" required maxLength={80} value={draft.when} onChange={(e) => setDraft({ ...draft, when: e.target.value })} />
                  </label>
                </>
              )}
              <label>
                <span className="font-semibold">{t.limit}</span>
                <input className="field mt-1 tabular-nums" required type="number" inputMode="numeric" min={20} max={1000000} value={draft.limit} onChange={(e) => setDraft({ ...draft, limit: e.target.value })} aria-describedby="limit-note" />
                <span id="limit-note" className="mt-1 block text-sm text-soft">{t.secret}</span>
              </label>
            </div>
            <fieldset className="mt-5">
              <legend className="font-semibold">{t.shops}</legend>
              {shops.map((s, i) => (
                <div key={i} className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,11rem)] gap-2">
                  <input className="field" aria-label={`${t.shopName} ${i + 1}`} placeholder={`${t.shopName} ${i + 1}`} maxLength={60} value={s.name} onChange={(e) => setShops(shops.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                  <select className="field" aria-label={`${t.shopLang} ${i + 1}`} value={s.lang} onChange={(e) => setShops(shops.map((x, j) => (j === i ? { ...x, lang: e.target.value as Lang } : x)))}>
                    {Object.entries(LANGUAGES).map(([k, l]) => <option key={k} value={k}>{l.native === l.name ? l.name : `${l.native} ${l.name}`}</option>)}
                  </select>
                </div>
              ))}
            </fieldset>
            <button className="btn btn-main mt-5 w-full sm:w-auto" disabled={busy !== null}>{busy === 'create' ? t.creating : t.call}</button>
          </form>
        )}
      </div>
      <div className="dock"><Composer label={t.change} hint={t.changeHint} words={words} busy={busy !== null} onSend={(b) => void understand(b)} onError={setError} /></div>
    </div>
  );
}
