import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { authorizeRoles } from '../middleware/rbac.middleware';
import { createLinkCode, redeemLinkCode } from '../controllers/parentLink.controller';

const router = Router();

router.use(authenticate);

router.post('/generate', authorizeRoles(['SCHOOL_ADMIN', 'TEACHER']), createLinkCode);
router.post('/redeem', authorizeRoles(['PARENT']), redeemLinkCode);

export default router;
