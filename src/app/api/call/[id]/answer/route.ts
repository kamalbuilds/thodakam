import { ApiError, route, shopView, spend, withCall } from '@/lib/api';
import { openCall } from '@/lib/engine';

export const maxDuration = 60;

export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await spend(req);
  const { practice, decline } = (await req.json().catch(() => ({}))) as { practice?: boolean; decline?: boolean };
  return withCall((await ctx.params).id, async ({ call, errand }) => {
    if (call.status !== 'ringing') throw new ApiError(409, 'This call was already answered.');
    if (decline) {
      call.status = 'declined';
      return { audio: null, view: shopView(call, errand) };
    }
    call.practice = practice === true;
    const line = await openCall(call, errand);
    return { audio: line.audio, view: shopView(call, errand) };
  });
});
