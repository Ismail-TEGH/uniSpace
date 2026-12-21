import { Router } from 'express';
import {
  createCourse,
  createSkill,
  searchCourses,
  searchSkills,
} from '../controllers/catalog.controller.js';
import { requireAuth, requireStudent } from '../middlewares/auth.middleware.js';
import { catalogCreateLimiter } from '../middlewares/rateLimit.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  createCourseSchema,
  createSkillSchema,
  searchSchema,
} from '../validators/catalog.validator.js';

const router = Router();
// Every catalogue route is for a signed-in student (the admin gets 403).
router.use(requireAuth, requireStudent);

router.get('/skills', validate(searchSchema, 'query'), searchSkills);
router.get('/courses', validate(searchSchema, 'query'), searchCourses);

// Order matters: validate first (a refused name does not use up the hourly limit), then the per-student limit.
router.post('/skills', validate(createSkillSchema), catalogCreateLimiter, createSkill);
router.post('/courses', validate(createCourseSchema), catalogCreateLimiter, createCourse);

export default router;
