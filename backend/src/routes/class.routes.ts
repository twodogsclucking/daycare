import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { authorizeRoles } from '../middleware/rbac.middleware';
import { createClass, listClasses, getClass, updateClass, deleteClass } from '../controllers/class.controller';
import { listPostsForClass } from '../controllers/post.controller';

const router = Router();

router.use(authenticate);

router.post('/', authorizeRoles(['SCHOOL_ADMIN']), createClass);
router.get('/', authorizeRoles(['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'PARENT']), listClasses);
router.get('/:id', authorizeRoles(['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'PARENT']), getClass);
router.patch('/:id', authorizeRoles(['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER']), updateClass);
router.delete('/:id', authorizeRoles(['SUPER_ADMIN', 'SCHOOL_ADMIN']), deleteClass);
router.get('/:id/posts', authorizeRoles(['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'PARENT']), listPostsForClass);

export default router;
