import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { authorizeRoles } from '../middleware/rbac.middleware';
import {
  createSchool,
  listSchools,
  getSchool,
  updateSchool,
  deleteSchool,
} from '../controllers/school.controller';
import { getQPayConfig, setQPayConfig, clearQPayConfig } from '../controllers/qpayConfig.controller';
import { listSchoolInvoices } from '../controllers/invoice.controller';

const router = Router();

// All school routes require authentication
router.use(authenticate);

router.post('/', authorizeRoles(['SUPER_ADMIN']), createSchool);
router.get('/', authorizeRoles(['SUPER_ADMIN', 'SCHOOL_ADMIN']), listSchools);
router.get('/:id', authorizeRoles(['SUPER_ADMIN', 'SCHOOL_ADMIN']), getSchool);
router.patch('/:id', authorizeRoles(['SUPER_ADMIN', 'SCHOOL_ADMIN']), updateSchool);
router.delete('/:id', authorizeRoles(['SUPER_ADMIN']), deleteSchool);

// Invoice sub-resource — SCHOOL_ADMIN only
router.get('/:id/invoices', authorizeRoles(['SCHOOL_ADMIN']), listSchoolInvoices);

// QPay config sub-resource — SCHOOL_ADMIN only (longer /clear path declared first)
router.post('/:id/qpay-config/clear', authorizeRoles(['SCHOOL_ADMIN']), clearQPayConfig);
router.get('/:id/qpay-config', authorizeRoles(['SCHOOL_ADMIN']), getQPayConfig);
router.put('/:id/qpay-config', authorizeRoles(['SCHOOL_ADMIN']), setQPayConfig);

export default router;
