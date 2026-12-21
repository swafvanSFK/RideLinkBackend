import type { FastifyReply, FastifyRequest } from 'fastify';
import { HttpError } from '../../middleware/errorHandler';
import { getTripByInviteCode } from '../../services/tripService';
import { inviteCodeParamSchema } from '../../utils/tripSchemas';

/**
 * GET /trips/by-code/:inviteCode
 * Looks up a trip preview by its 6-character invite code (live GPS hidden until joined).
 */
export async function getTripPreviewByCode(
  request: FastifyRequest<{ Params: { inviteCode: string } }>,
  reply: FastifyReply,
) {
  const user = request.dbUser!;
  const parsedCode = inviteCodeParamSchema.safeParse(request.params.inviteCode);
  if (!parsedCode.success) {
    throw new HttpError(400, 'Invalid invite code format.');
  }

  const trip = await getTripByInviteCode(parsedCode.data, user.id);
  return reply.code(200).send(trip);
}
