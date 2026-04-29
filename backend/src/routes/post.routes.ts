import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { authorizeRoles } from '../middleware/rbac.middleware';
import { createPost, getPost, updatePost, deletePost } from '../controllers/post.controller';

const router = Router();

router.use(authenticate);

router.post('/', authorizeRoles(['TEACHER']), createPost);
router.get('/:id', authorizeRoles(['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'PARENT']), getPost);
router.patch('/:id', authorizeRoles(['TEACHER']), updatePost);
router.delete('/:id', authorizeRoles(['TEACHER']), deletePost);

export default router;
