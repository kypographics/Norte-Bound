import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.mjs';
import { closePool } from './config/db.mjs';
import healthRoutes from './routes/health.routes.mjs';
import authRoutes from './routes/auth.routes.mjs';
import destinationRoutes from './routes/destination.routes.mjs';
import adminDestinationRoutes from './routes/admin.destination.routes.mjs';
import recommendationRoutes from './routes/recommendation.routes.mjs';
import itineraryRoutes from './routes/itinerary.routes.mjs';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.mjs';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const adminWebDir = path.resolve(currentDir, '../../admin-web');
const uploadsDir = path.resolve(currentDir, '../public/uploads');
const resetPasswordPage = path.resolve(currentDir, './views/reset-password.html');

const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
const allowedOrigins = (env.CORS_ORIGIN ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
app.use(
  cors(
    allowedOrigins.length > 0
      ? {
          origin(origin, callback) {
            // Allow native mobile / non-browser clients without Origin header
            if (!origin || allowedOrigins.includes(origin)) {
              return callback(null, true);
            }
            return callback(null, false);
          },
        }
      : undefined,
  ),
);
app.use(express.json({ limit: '8mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static(uploadsDir, { maxAge: '7d' }));

app.use(
  '/admin',
  express.static(adminWebDir, {
    etag: true,
    maxAge: 0,
    setHeaders(res) {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    },
  }),
);
app.get('/reset-password', (req, res) => {
  res.sendFile(resetPasswordPage);
});
app.use('/api/v1', healthRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/destinations', destinationRoutes);
app.use('/api/v1/admin/destinations', adminDestinationRoutes);
app.use('/api/v1/recommendations', recommendationRoutes);
app.use('/api/v1/itineraries', itineraryRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

const server = app.listen(env.PORT, '0.0.0.0', () => {
  console.log(`[norte-bound] API listening on port ${env.PORT} (${env.NODE_ENV})`);
  console.log(`[norte-bound] Health check: http://localhost:${env.PORT}/api/v1/health`);
});

async function shutdown(signal) {
  console.log(`[norte-bound] Received ${signal}. Shutting down gracefully...`);

  server.close(async () => {
    try {
      await closePool();
      process.exit(0);
    } catch (error) {
      console.error('[norte-bound] Error while closing the database pool.', error);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

export default app;
