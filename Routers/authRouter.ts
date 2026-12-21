import type { FastifyPluginAsync } from 'fastify';
import { getMe, syncUser, updateMe } from '../controller/authHandler';
import { requireFirebaseAuth } from '../middleware/authMiddleware';

export const authRouter: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireFirebaseAuth);

  fastify.post('/google', syncUser);
  fastify.post('/sync', syncUser);
  fastify.get('/me', getMe);
  fastify.patch('/me', updateMe);
};
