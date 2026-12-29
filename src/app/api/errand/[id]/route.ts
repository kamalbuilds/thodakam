import { ApiError, route } from '@/lib/api';
import { get, type Call, type Errand } from '@/lib/store';

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const errand = await get<Errand>(`errand:${(await ctx.params).id}`);
  if (!errand) throw new ApiError(404, 'This errand has expired.');
  const calls = (await Promise.all(errand.callIds.map((id) => get<Call>(`call:${id}`)))).filter((c) => c !== null);
  return { errand, calls };
});
