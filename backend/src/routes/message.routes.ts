import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { authorizeRoles } from '../middleware/rbac.middleware';
import { sendMessage, listConversation, listInbox, deleteMessage } from '../controllers/message.controller';

const router = Router();

router.use(authenticate);

// Static routes before dynamic to prevent /inbox and /with/:userId being caught by /:id
router.post('/', authorizeRoles(['TEACHER', 'PARENT']), sendMessage);
router.get('/inbox', authorizeRoles(['TEACHER', 'PARENT']), listInbox);
router.get('/with/:userId', authorizeRoles(['TEACHER', 'PARENT']), listConversation);
router.delete('/:id', authorizeRoles(['TEACHER', 'PARENT']), deleteMessage);

export default router;
