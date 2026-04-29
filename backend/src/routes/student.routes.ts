import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { authorizeRoles } from '../middleware/rbac.middleware';
import { createStudent, listStudents, getStudent, updateStudent, deleteStudent } from '../controllers/student.controller';
import { listStudentLogs } from '../controllers/studentLog.controller';

const router = Router();

router.use(authenticate);

router.post('/', authorizeRoles(['SCHOOL_ADMIN', 'TEACHER']), createStudent);
router.get('/', authorizeRoles(['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'PARENT']), listStudents);
router.get('/:id', authorizeRoles(['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'PARENT']), getStudent);
router.patch('/:id', authorizeRoles(['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER']), updateStudent);
router.delete('/:id', authorizeRoles(['SUPER_ADMIN', 'SCHOOL_ADMIN']), deleteStudent);
router.get('/:id/logs', authorizeRoles(['TEACHER', 'PARENT']), listStudentLogs);

export default router;
