'use client';
import { useEffect, useRef, useState } from 'react';
import { CUSTOMER_TEXT } from '@/lib/customer-text';
import { LANGUAGES, type Lang } from '@/lib/languages';
import { hear as listenTo } from './floor/lines';
import { play, post, stopSpeaker, unlockSpeaker } from './client';

/** One button that says how the calls went, in the customer's language. Render it once every call is over. */
export function Tell({ errandId, lang = 'en' }: { errandId: string; lang?: Lang }) {
  const t = CUSTOMER_TEXT[lang];
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      stopSpeaker();
    };
  }, []);

  async function hear() {
    listenTo(null);
    unlockSpeaker();
    setBusy(true);
    setError('');
    try {
      // The server keeps the answer, so asking again costs nothing and picks up a booking.
      const r = await post<{ text: string; audio: string }>(`/api/errand/${errandId}/tell`);
      if (!here.current) return;
      setText(r.text);
      setBusy(false);
      await play(r.audio);
    } catch (e) {
      setError(lang === 'en' ? (e as Error).message : t.error);
      setBusy(false);
    }
  }

  return (
    <div lang={LANGUAGES[lang].code} className="mt-5">
      <button type="button" className="btn btn-main min-h-16 w-full text-lg sm:w-auto" disabled={busy} onClick={() => void hear()}>
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 9h4l5-4v14l-5-4H4zM17 8.5a5 5 0 0 1 0 7M20 5.5a9 9 0 0 1 0 13" />
        </svg>
        {busy ? t.tellWait : t.tell}
      </button>
      <p role="status" className="mt-3 max-w-[60ch] text-xl leading-relaxed">{text}</p>
      {error && <p role="alert" className="mt-2 font-semibold text-serial">{error}</p>}
    </div>
  );
}
