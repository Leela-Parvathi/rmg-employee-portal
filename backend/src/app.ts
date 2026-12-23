import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import employeeRoutes from './routes/employeeRoutes';
import documentRoutes from './routes/documentRoutes';
import availabilityRoutes from './routes/availabilityRoutes';
import allocationRoutes from './routes/allocationRoutes';
import interviewRoutes from './routes/interviewRoutes';
import reportRoutes from './routes/reportRoutes';
import projectDirectoryRoutes from './routes/projectDirectoryRoutes';
import { errorHandler } from './middleware/errorHandler';
import { ensureStorageDirs } from './services/storageService';

ensureStorageDirs();

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'rmg-portal-backend' });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/availability', availabilityRoutes);
app.use('/api/allocations', allocationRoutes);
app.use('/api/interviews', interviewRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/project-directory', projectDirectoryRoutes);

app.use(errorHandler);

export default app;
