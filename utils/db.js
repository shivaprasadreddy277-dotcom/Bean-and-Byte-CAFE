import mongoose from 'mongoose';
import { MenuItem } from '../models/MenuItem.js';
import { Order } from '../models/Order.js';
import { PosTransaction } from '../models/PosTransaction.js';
import { ShiftRecord } from '../models/ShiftRecord.js';
import { User } from '../models/User.js';

const models = [User, MenuItem, Order, PosTransaction, ShiftRecord];

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error('MONGODB_URI is required. Configure MongoDB Atlas before starting the server.');
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: Number(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS) || 10000,
    });
    await Promise.all(models.map((model) => model.createIndexes()));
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

export async function disconnectDatabase() {
  await mongoose.disconnect();
}

export function isDatabaseReady() {
  return mongoose.connection.readyState === 1;
}
