import { Router } from 'express';
import { getOfficerMap, getPublicMap } from '../controllers/reportController.js';
import { authenticateOfficer, authorizeRoles } from '../middlewares/authMiddleware.js';

const router: Router = Router();

router.get(
  '/officer',
  authenticateOfficer,
  authorizeRoles('admin', 'field_officer', 'health_analyst'),
  getOfficerMap
);
router.get(
  '/admin',
  authenticateOfficer,
  authorizeRoles('admin', 'field_officer', 'health_analyst'),
  getOfficerMap
);
router.get('/', getPublicMap);

export default router;
