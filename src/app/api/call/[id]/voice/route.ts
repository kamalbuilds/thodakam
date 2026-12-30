import { ApiError, loadCall, route, spend } from '@/lib/api';
import { LANGUAGES } from '@/lib/languages';
import { speak } from '@/lib/sarvam';

export const maxDuration = 60;

/** Voices one stored line again. A real shop's voice is never kept, so it is never imitated either. */
export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await spend(req);
  const { turn } = (await req.json().catch(() => ({}))) as { turn?: unknown };
  const { call } = await loadCall((await ctx.params).id);
  const line = Number.isInteger(turn) ? call.turns[turn as number] : undefined;
  if (!line) throw new ApiError(400, 'That line is not in this call.');
  if (line.who === 'shop' && !call.practice) throw new ApiError(403, "The shop's voice is not kept.");
  const { code, caller, shop } = LANGUAGES[call.lang];
  return { audio: await speak(line.text, code, line.who === 'caller' ? caller : shop) };
});
