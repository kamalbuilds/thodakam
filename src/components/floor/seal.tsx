import { LANGUAGES, type Lang } from '@/lib/languages';
import { upper } from '../history';

/** The first letter of each voice's own name, in the script of the shop it calls. */
const LETTER: Record<Lang, string> = { hi: 'रि', bn: 'রূ', ta: 'தே', te: 'బి', kn: 'ಸ', ml: 'നി', mr: 'इ', gu: 'પૂ', pa: 'ਆ', od: 'ଇ', en: 'S' };

export const callerName = (lang: Lang) => upper(LANGUAGES[lang].caller.split('_')[0]);

/** The caller's rubber seal. It lands on the slip when the caller is sent. */
export const Seal = ({ lang, sent, ringing = false }: { lang: Lang; sent: boolean; ringing?: boolean }) => (
  <span key={String(sent)} aria-hidden="true" lang={LANGUAGES[lang].code} className={`seal ${sent ? 'seal-sent' : ''} ${ringing ? 'seal-ringing' : ''}`}>
    <span>{LETTER[lang]}</span>
  </span>
);
