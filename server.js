import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { errorHandler } from './middleware/errorHandler.js';
import { requestLogger } from './middleware/logger.js';
import authRoutes from './routes/authRoutes.js';
import drinkRoutes from './routes/drinkRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import managerRoutes from './routes/managerRoutes.js';
import { connectDatabase, disconnectDatabase, isDatabaseReady } from './utils/db.js';
import { validateJwtSecret } from './utils/jwt.js';
import { sendError } from './utils/response.js';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(requestLogger);

// RESTful API routers
app.use('/api/auth', authRoutes);
app.use('/api/menu', drinkRoutes);
app.use('/api/drinks', drinkRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/manager', managerRoutes);
app.use('/api/reports', reportRoutes);

app.get('/api/health', (_req, res) => {
  if (!isDatabaseReady()) {
    sendError(res, 503, 'MongoDB is unavailable.');
    return;
  }
  res.json({
    success: true,
    data: { status: 'healthy', database: 'MongoDB', currency: 'INR' },
    message: 'Bean & Byte API is running.',
  });
});

// Unknown API routes return structured 404 JSON
app.use('/api', (_req, res) => {
  sendError(res, 404, 'API endpoint not found.');
});

export async function startServer() {
  validateJwtSecret();
  await connectDatabase();
  return new Promise((resolve, reject) => {
    const isProd = process.env.NODE_ENV === 'production';
    const distDir = path.resolve(process.cwd(), 'dist');

    if (!isProd) {
      import('vite')
        .then(({ createServer: createViteServer }) =>
          createViteServer({
            server: { middlewareMode: true },
            appType: 'spa',
          })
        )
        .then((vite) => {
          app.use(vite.middlewares);
          listen();
        })
        .catch(reject);
    } else {
      if (fs.existsSync(distDir)) {
        app.use(express.static(distDir));
        app.get('*', (_req, res) => {
          res.sendFile(path.join(distDir, 'index.html'));
        });
      }
      listen();
    }

    function listen() {
      app.use(errorHandler);

      let listening = false;
      const server = app.listen(PORT, '0.0.0.0', () => {
        listening = true;
        console.log(`Bean & Byte server listening on http://localhost:${PORT}`);
        resolve(server);
      });
      server.on('error', (err) => {
        if (listening) {
          console.error('Bean & Byte server error:', err);
        } else {
          reject(err);
        }
      });
    }
  });
}

startServer()
  .catch(async (err) => {
    console.error('Failed to start Bean & Byte server:', err.message);
    await disconnectDatabase();
    process.exitCode = 1;
  });

process.once('SIGINT', async () => {
  await disconnectDatabase();
  process.exit(0);
});
process.once('SIGTERM', async () => {
  await disconnectDatabase();
  process.exit(0);
});
