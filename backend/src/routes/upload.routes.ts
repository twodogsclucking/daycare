import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { presignUpload, completeUpload, getUpload, listUploads } from '../controllers/upload.controller';

const router = Router();

router.use(authenticate);
router.post('/presign', presignUpload);
router.get('/', listUploads);
router.get('/:id', getUpload);
router.post('/:id/complete', completeUpload);

export default router;
