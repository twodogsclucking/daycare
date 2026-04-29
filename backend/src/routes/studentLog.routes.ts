import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { authorizeRoles } from '../middleware/rbac.middleware';
import { createStudentLog, deleteStudentLog } from '../controllers/studentLog.controller';

const router = Router();

router.use(authenticate);

router.post('/', authorizeRoles(['TEACHER']), createStudentLog);
router.delete('/:id', authorizeRoles(['TEACHER']), deleteStudentLog);

export default router;
