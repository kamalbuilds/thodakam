import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { rupees } from '@/components/slip';
import { LANGUAGES } from '@/lib/languages';
import { faithful, paperNotes } from '@/lib/quote';
import { toSpoken } from '@/lib/sarvam';
import { SHOP_TEXT } from '@/lib/shop-text';
import { get, lock, put, underCap, unlock, type Call, type Errand } from '@/lib/store';

export const maxDuration = 60;

type Words = NonNullable<Call['spoken']>;
type Props = { params: Promise<{ id: string }> };

/** Translated on the first view and kept on the call. English stands in if translation fails. */
async function shopWords(call: Call, english: Words): Promise<Words> {
  const { code } = LANGUAGES[call.lang];
  if (code === 'en-IN') return english;
  if (call.spoken) return call.spoken;
  // One paid try at a time, under the site's cap. The lock runs out by itself, so a failure is not retried on every view.
  if (!(await lock(`words:${call.id}`)) || !(await underCap('all', 1500))) return english;
  try {
    const [job, time, ...notes] = await Promise.all(
      [english.job, english.time, ...english.notes].map(async (s) => faithful(s, await toSpoken(s, code))),
    );
    const spoken = { job, time, notes };
    // The call's lock, so a confirmation saved meanwhile is not overwritten.
    if (await lock(call.id)) {
      try {
        const now = await get<Call>(`call:${call.id}`);
        if (now) await put(`call:${call.id}`, { ...now, spoken });
      } finally {
        await unlock(call.id);
      }
    }
    return spoken;
  } catch (e) {
    console.error(e);
    return english;
  }
}

/** What the paper may show. The errand id and the customer's limit are not passed on. */
const load = cache(async (id: string) => {
  const call = await get<Call>(`call:${id}`);
  const errand = call && (await get<Errand>(`errand:${call.errandId}`));
  if (!call || !errand || call.status !== 'done' || call.outcome !== 'quote') notFound();
  const english = { job: errand.job, time: call.time!, notes: paperNotes(call.notes ?? [], call.bids) };
  return {
    shop: call.shop,
    lang: call.lang,
    practice: call.practice,
    price: call.price!,
    agreedAt: call.agreedAt,
    booked: errand.bookedCallId === call.id,
    english,
    local: await shopWords(call, english),
  };
});

const day = (at: number, code: string) =>
  new Intl.DateTimeFormat(`${code}-u-nu-latn`, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(at);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const q = await load((await params).id);
  const t = SHOP_TEXT[q.lang];
  const title = `${q.shop}: ${rupees(q.price)}, ${q.local.job}`;
  const agreed = q.agreedAt ? `. ${t.qDate}: ${day(q.agreedAt, LANGUAGES[q.lang].code)}` : '';
  const description = `${t.qTime}: ${q.local.time}${agreed}`;
  return { title, description, openGraph: { title, description }, robots: { index: false, follow: false } };
}

export default async function QuotePage({ params }: Props) {
  const q = await load((await params).id);
  const { code } = LANGUAGES[q.lang];
  const t = SHOP_TEXT[q.lang];
  const en = SHOP_TEXT.en;

  /** The shop's language, with English under it when the two differ. */
  const both = (local: string, english: string) => (
    <>
      <span lang={code} className="block">{local}</span>
      {local !== english && <span lang="en" className="block text-sm font-normal text-soft">{english}</span>}
    </>
  );
  const row = (label: 'qJob' | 'qPrice' | 'qTime' | 'qDate', value: React.ReactNode) => (
    <div className="grid grid-cols-[7rem_minmax(0,1fr)] items-baseline gap-3 border-b border-rule py-3">
      <dt className="text-sm text-soft">{both(t[label], en[label])}</dt>
      <dd className="text-xl leading-snug font-semibold break-words">{value}</dd>
    </div>
  );

  return (
    <main className="mx-auto min-h-dvh max-w-md px-4 py-8 sm:py-12">
      <article className="slip" style={{ '--copy': 'var(--color-copy-1)' } as React.CSSProperties}>
        <p className="font-semibold text-serial">{both(t.qTitle, en.qTitle)}</p>
        {q.practice && <p className="chip mt-3 text-serial">{both(t.qPractice, en.qPractice)}</p>}
        <h1 className="mt-3 mb-3 text-[38px] leading-tight font-semibold break-words">{q.shop}</h1>
        <dl className="border-t-2 border-ink">
          {row('qJob', both(q.local.job, q.english.job))}
          {row('qPrice', <span className="font-hand text-[44px] leading-none">{rupees(q.price)}</span>)}
          {row('qTime', both(q.local.time, q.english.time))}
          {q.agreedAt && row('qDate', both(day(q.agreedAt, code), day(q.agreedAt, 'en-IN')))}
        </dl>
        {q.english.notes.length > 0 && (
          <section className="mt-4">
            <h2 className="text-sm text-soft">{both(t.qExtra, en.qExtra)}</h2>
            <ul className="mt-2 list-disc space-y-2 pl-5">
              {q.english.notes.map((n, i) => <li key={i}>{both(q.local.notes[i] ?? n, n)}</li>)}
            </ul>
          </section>
        )}
        <p className={`chip mt-5 ${q.booked ? 'text-yes' : 'text-ink'}`}>{q.booked ? both(t.qBooked, en.qBooked) : both(t.qNotBooked, en.qNotBooked)}</p>
      </article>
      <p lang="en" className="mt-4 text-center font-hand text-xl text-soft">Thoda Kam</p>
    </main>
  );
}
