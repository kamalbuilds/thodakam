import { ApiError, route, shopView, spend, withCall } from '@/lib/api';
import { openCall } from '@/lib/engine';

export const maxDuration = 60;

export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await spend(req);
  const { practice, errandId, decline } = (await req.json().catch(() => ({}))) as { practice?: boolean; errandId?: string; decline?: boolean };
  return withCall((await ctx.params).id, async ({ call, errand }) => {
    if (call.status !== 'ringing') throw new ApiError(409, 'This call was already answered.');
    if (decline) {
      call.status = 'declined';
      return { audio: null, view: shopView(call, errand) };
    }
    // The AI shop's prices follow the customer's limit, so only the customer may start one. A shop never sees the errand id.
    if (practice && errandId !== errand.id) throw new ApiError(403, 'Only the customer can start a practice call.');
    call.practice = practice === true;
    const line = await openCall(call, errand);
    return { audio: line.audio, view: shopView(call, errand) };
  });
});
