import { ApiError, route, spend } from '@/lib/api';
import { LANGUAGES, type Lang } from '@/lib/languages';
import { speak, toSpoken } from '@/lib/sarvam';
import { get, loadErrand, lock, put, unlock } from '@/lib/store';
import { indiaDay, tellText } from '@/lib/tell';

export const maxDuration = 60;

type Told = { text: string; audio: string; lang: Lang };

/** A spoken summary for the customer once every call is over. */
export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const found = await loadErrand(id);
  if (!found) throw new ApiError(404, 'This errand has expired.');
  const { errand, calls } = found;
  if (!calls.length || calls.length < errand.callIds.length || !calls.every((c) => c.status === 'done' || c.status === 'declined'))
    throw new ApiError(409, 'Still on the calls.');

  // Booking and the day change what there is to say, so both are part of the key.
  const key = `tell:${id}:${errand.bookedCallId ?? ''}:${indiaDay(Date.now())}`;
  const kept = await get<Told>(key);
  if (kept) return kept;
  await spend(req);
  if (!(await lock(`tell:${id}`))) throw new ApiError(409, 'Still getting your answer ready.');
  try {
    const raced = await get<Told>(key);
    if (raced) return raced;
    const lang = errand.lang ?? 'en';
    const { code, caller } = LANGUAGES[lang];
    const text = await tellText(calls, errand.bookedCallId, lang, (en) => toSpoken(en, code));
    const told: Told = { text, audio: await speak(text, code, caller), lang };
    await put(key, told);
    return told;
  } finally {
    await unlock(`tell:${id}`);
  }
});
