import { Router } from 'express';
import { z } from 'zod';
import { requireFirebaseAuth } from '../../middleware/auth.middleware';
import { HttpError } from '../../middleware/error.middleware';
import {
  getUserByFirebaseUid,
  serializeUser,
  syncFirebaseUser,
  updateUserProfile,
} from './auth.service';

export const authRouter = Router();

const syncProfileSchema = z
  .object({
    displayName: z.string().trim().min(2).max(60).optional(),
  })
  .optional();

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(60).optional(),
  defaultVehicleType: z.enum(['MOTORCYCLE', 'CAR']).optional(),
});

/**
 * POST /auth/google (and alias POST /auth/sync)
 * Client signs in via Firebase (Google or Email/Password), then sends the Firebase ID token in
 * `Authorization: Bearer <idToken>`. Verifies the token and upserts the rider in PostgreSQL.
 */
async function handleSyncUser(
  req: Parameters<Parameters<typeof authRouter.post>[1]>[0],
  res: Parameters<Parameters<typeof authRouter.post>[1]>[1],
) {
  const firebaseUser = req.firebaseUser;
  if (!firebaseUser) {
    throw new HttpError(401, 'Unauthorized');
  }

  const parsed = syncProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new HttpError(400, 'Invalid auth payload.', parsed.error.flatten().fieldErrors);
  }

  const user = await syncFirebaseUser(firebaseUser, parsed.data?.displayName);
  res.status(200).json({ user: serializeUser(user) });
}

authRouter.post('/google', requireFirebaseAuth, handleSyncUser);
authRouter.post('/sync', requireFirebaseAuth, handleSyncUser);

/**
 * GET /auth/me
 * Returns the authenticated rider's profile from PostgreSQL.
 */
authRouter.get('/me', requireFirebaseAuth, async (req, res) => {
  const firebaseUser = req.firebaseUser;
  if (!firebaseUser) {
    throw new HttpError(401, 'Unauthorized');
  }

  const user = await getUserByFirebaseUid(firebaseUser.uid);
  if (!user) {
    throw new HttpError(404, 'Rider profile not found. Call POST /auth/google first.');
  }

  res.status(200).json({ user: serializeUser(user) });
});

/**
 * PATCH /auth/me
 * Updates the authenticated rider's displayName or defaultVehicleType.
 */
authRouter.patch('/me', requireFirebaseAuth, async (req, res) => {
  const firebaseUser = req.firebaseUser;
  if (!firebaseUser) {
    throw new HttpError(401, 'Unauthorized');
  }

  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new HttpError(400, 'Invalid profile payload.', parsed.error.flatten().fieldErrors);
  }

  const user = await updateUserProfile(firebaseUser.uid, parsed.data);
  res.status(200).json({ user: serializeUser(user) });
});
