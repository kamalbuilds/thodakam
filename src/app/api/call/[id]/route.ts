import { loadCall, route, shopView } from '@/lib/api';

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const { call, errand } = await loadCall((await ctx.params).id);
  return shopView(call, errand);
});
