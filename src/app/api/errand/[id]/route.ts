import { ApiError, route } from '@/lib/api';
import { loadErrand } from '@/lib/store';

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const found = await loadErrand((await ctx.params).id);
  if (!found) throw new ApiError(404, 'This errand has expired.');
  return found;
});
