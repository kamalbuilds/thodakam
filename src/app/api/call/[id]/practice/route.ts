import { ApiError, route, shopView, spend, withCall } from '@/lib/api';
import { hearShop, practiceReply } from '@/lib/engine';

export const maxDuration = 60;

export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await spend(req);
  return withCall((await ctx.params).id, async ({ call, errand }) => {
    if (call.status !== 'live' || !call.practice) throw new ApiError(409, 'This practice call has ended.');
    const shop = await practiceReply(call, errand);
    const line = await hearShop(call, errand, shop.text);
    return { shopAudio: shop.audio, audio: line.audio, view: shopView(call, errand) };
  });
});
