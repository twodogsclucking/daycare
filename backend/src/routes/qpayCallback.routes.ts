import { Router, raw } from 'express';
import { handleQPayCallback } from '../controllers/qpayCallback.controller';

// NOTE: This route is intentionally NOT behind `authenticate`.
// The caller is QPay, not a logged-in user. Authentication is
// performed via HMAC signature verification inside the handler.
//
// NOTE: This route uses `express.raw` instead of the global
// `express.json()` middleware so that HMAC verification can run
// against the exact bytes QPay signed. The handler parses the
// JSON manually AFTER signature verification.
const router = Router();

router.post(
  '/callback',
  raw({ type: 'application/json', limit: '100kb' }),
  handleQPayCallback,
);

export default router;
