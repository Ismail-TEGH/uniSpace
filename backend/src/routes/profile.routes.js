import { Router } from 'express';
import {
  getMyProfile,
  getPictureUploadUrl,
  saveMyProfile,
} from '../controllers/profile.controller.js';
import { requireAuth, requireStudent } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { pictureUploadSchema, saveProfileSchema } from '../validators/profile.validator.js';

const router = Router();
// Every profile route is for a signed-in student (the admin has no profile and gets 403).
router.use(requireAuth, requireStudent);

router.get('/me', getMyProfile);
router.put('/me', validate(saveProfileSchema), saveMyProfile);
router.post('/picture-upload-url', validate(pictureUploadSchema), getPictureUploadUrl);

export default router;
