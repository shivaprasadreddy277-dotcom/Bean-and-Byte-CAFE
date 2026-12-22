require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const mongoose = require('mongoose');
const { MenuItem } = require('./models/MenuItem');
const { Order } = require('./models/Order');
const { PosTransaction } = require('./models/PosTransaction');
const { ShiftRecord } = require('./models/ShiftRecord');
const { User } = require('./models/User');
const configureDns = require('./utils/configureDns');
const { errorHandler } = require('./middleware/errorHandler');
const { requestLogger } = require('./middleware/logger');
const authRoutes = require('./routes/authRoutes');
const drinkRoutes = require('./routes/drinkRoutes');
const orderRoutes = require('./routes/orderRoutes');
const reportRoutes = require('./routes/reportRoutes');
const managerRoutes = require('./routes/managerRoutes');
const { validateJwtSecret } = require('./utils/jwt');
const { sendError } = require('./utils/response');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const models = [User, MenuItem, Order, PosTransaction, ShiftRecord];

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(requestLogger);

app.use('/api/auth', authRoutes);
app.use('/api/menu', drinkRoutes);
app.use('/api/drinks', drinkRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/manager', managerRoutes);
app.use('/api/reports', reportRoutes);

app.get('/api/health', function healthCheck(_req, res) {
  if (mongoose.connection.readyState !== 1) {
    sendError(res, 503, 'MongoDB is unavailable.');
    return;
  }
  res.json({
    success: true,
    data: { status: 'healthy', database: 'MongoDB', currency: 'INR' },
    message: 'Bean & Byte API is running.',
  });
});

app.use('/api', function handleUnknownApiRoute(_req, res) {
  sendError(res, 404, 'API endpoint not found.');
});

async function connectDatabase() {
  const uri = process.env.MONGODB_URI && process.env.MONGODB_URI.trim();
  if (!uri) {
    throw new Error('MONGODB_URI is required. Configure MongoDB Atlas before starting the server.');
  }

  try {
    configureDns();
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: Number(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS) || 10000,
    });
    await Promise.all(models.map(function createModelIndexes(model) {
      return model.createIndexes();
    }));
    console.log('[DB] Connected to MongoDB.');
  } catch (error) {
    try {
      await mongoose.disconnect();
    } catch (disconnectError) {
      console.error('[DB] Could not close failed MongoDB connection:', disconnectError.message);
    }
    throw new Error(`MongoDB connection failed: ${error.message}`, { cause: error });
  }
}

async function disconnectDatabase() {
  await mongoose.disconnect();
}

async function startServer() {
  validateJwtSecret();
  await connectDatabase();

  const isProduction = process.env.NODE_ENV === 'production';
  const distDirectory = path.resolve(process.cwd(), 'dist');

  if (!isProduction) {
    const vite = require('vite');
    const viteServer = await vite.createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(viteServer.middlewares);
  } else if (fs.existsSync(distDirectory)) {
    app.use(express.static(distDirectory));
    app.get('*', function serveApp(_req, res) {
      res.sendFile(path.join(distDirectory, 'index.html'));
    });
  }

  app.use(errorHandler);

  const server = await new Promise(function waitForServer(resolve, reject) {
    const httpServer = app.listen(PORT, '0.0.0.0', function onListening() {
      console.log(`Bean & Byte server listening on http://localhost:${PORT}`);
      resolve(httpServer);
    });
    httpServer.on('error', reject);
  });

  return server;
}

if (require.main === module) {
  startServer().catch(async function handleStartupError(error) {
    console.error('Failed to start Bean & Byte server:', error.message);
    await disconnectDatabase();
    process.exitCode = 1;
  });

  process.once('SIGINT', async function handleSigint() {
    await disconnectDatabase();
    process.exit(0);
  });

  process.once('SIGTERM', async function handleSigterm() {
    await disconnectDatabase();
    process.exit(0);
  });
}

module.exports = { app, startServer, connectDatabase, disconnectDatabase };
