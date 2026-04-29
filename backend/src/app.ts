import express, { Request, Response } from 'express';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.routes';
import schoolRoutes from './routes/school.routes';
import classRoutes from './routes/class.routes';
import messageRoutes from './routes/message.routes';
import invoiceRoutes from './routes/invoice.routes';
import studentRoutes from './routes/student.routes';
import parentLinkRoutes from './routes/parentLink.routes';
import postRoutes from './routes/post.routes';
import studentLogRoutes from './routes/studentLog.routes';
import uploadRoutes from './routes/upload.routes';
import qpayCallbackRoutes from './routes/qpayCallback.routes';

dotenv.config();

const app = express();

// Skip express.json() for the QPay callback route — that route uses express.raw()
// so HMAC can be verified against the exact bytes QPay signed.
app.use((req, res, next) => {
  if (req.path === '/api/qpay/callback') return next();
  return express.json()(req, res, next);
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/schools', schoolRoutes);
app.use('/api/classes', classRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/parent-links', parentLinkRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/student-logs', studentLogRoutes);
app.use('/api/uploads', uploadRoutes);
// Unauthenticated external-webhook endpoint — HMAC-verified inside handler
app.use('/api/qpay', qpayCallbackRoutes);

export default app;
