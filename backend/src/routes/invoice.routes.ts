import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { authorizeRoles } from '../middleware/rbac.middleware';
import { createInvoice, listInvoices, getInvoice, markInvoicePaid, deleteInvoice, listInvoicePayments, getInvoiceQr } from '../controllers/invoice.controller';

const router = Router();

router.use(authenticate);

router.post('/', authorizeRoles(['SCHOOL_ADMIN']), createInvoice);
router.get('/', authorizeRoles(['SCHOOL_ADMIN', 'TEACHER', 'PARENT']), listInvoices);
router.get('/:id/payments', authorizeRoles(['SCHOOL_ADMIN']), listInvoicePayments);
router.get('/:id', authorizeRoles(['SCHOOL_ADMIN', 'TEACHER', 'PARENT']), getInvoice);
router.post('/:id/pay', authorizeRoles(['SCHOOL_ADMIN']), markInvoicePaid);
router.post('/:id/qr', authorizeRoles(['PARENT', 'SCHOOL_ADMIN']), getInvoiceQr);
router.delete('/:id', authorizeRoles(['SCHOOL_ADMIN']), deleteInvoice);

export default router;
