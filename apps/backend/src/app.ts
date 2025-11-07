import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import eventsRoutes from './routes/events.routes';
import adminRoutes from './routes/admin.routes';
import { errorHandler } from './middleware/error-handler.middleware';

const app: Application = express();

app.use(helmet());
app.use(cors());
app.use(compression());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/events', eventsRoutes);
app.use('/api/admin', adminRoutes);

app.use(errorHandler);

export default app;
