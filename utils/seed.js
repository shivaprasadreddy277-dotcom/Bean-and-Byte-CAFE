import 'dotenv/config';
import mongoose from 'mongoose';
import { MenuItem } from '../models/MenuItem.js';
import { User } from '../models/User.js';
import { connectDatabase, disconnectDatabase } from './db.js';
import { getDemoManager, INITIAL_MENU_ITEMS } from './seedData.js';

const LEGACY_CATEGORY_MAP = {
  Espresso: 'Coffee & Beverages',
  'Cold Coffee': 'Coffee & Beverages',
  'Pour-Over': 'Coffee & Beverages',
  'Tea & Matcha': 'Tea & Hot Drinks',
  Seasonal: 'Coffee & Beverages',
};

async function migrateLegacyDrinks() {
  if ((await MenuItem.countDocuments()) > 0) return 0;
  const legacyDrinks = await mongoose.connection.db.collection('drinks').find({}).toArray();
  if (!legacyDrinks.length) return 0;

  await MenuItem.insertMany(
    legacyDrinks.map((drink) => ({
      name: drink.name,
      description: drink.description,
      category: LEGACY_CATEGORY_MAP[drink.category] || 'Coffee & Beverages',
      price: drink.price,
      image: drink.imageUrl || '',
      tags: drink.tags || [],
      isAvailable: drink.inStock !== false,
      isIced: Boolean(drink.isIced),
      tastingNotes: drink.tastingNotes || '',
      sizeOz: drink.sizeOz || 12,
    })),
    { ordered: false }
  );
  return legacyDrinks.length;
}

async function migrateLegacyOrders() {
  const collection = mongoose.connection.db.collection('orders');
  const legacyOrders = await collection.find({ customer: { $exists: false } }).toArray();
  for (const order of legacyOrders) {
    const items = [];
    for (const oldItem of order.items || []) {
      const menuItem = await MenuItem.findOne({ name: oldItem.name }).select('_id');
      const customizationSnapshot = [];
      if (oldItem.customizations?.milk && oldItem.customizations.milk !== 'Whole Milk') {
        customizationSnapshot.push(`Milk: ${oldItem.customizations.milk}`);
      }
      if (oldItem.customizations?.extraShot) customizationSnapshot.push('Extra shot');
      for (const syrup of oldItem.customizations?.syrups || []) {
        customizationSnapshot.push(`Syrup: ${syrup}`);
      }
      items.push({
        menuItem: menuItem?._id || oldItem.drink,
        productName: oldItem.name,
        unitPrice: oldItem.unitPrice,
        quantity: oldItem.quantity,
        customizations: customizationSnapshot,
      });
    }

    const status = order.status === 'Brewing' ? 'Preparing' : order.status;
    await collection.updateOne(
      { _id: order._id },
      {
        $set: {
          customer: order.user,
          customerName: order.customerName || 'Café customer',
          items,
          subtotal: Number(order.totalPrice || 0),
          tax: 0,
          totalAmount: Number(order.totalPrice || 0),
          paymentMethod: 'Card',
          paymentStatus: 'Demo - not processed',
          status: ['Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled'].includes(status)
            ? status
            : 'Pending',
        },
        $unset: { user: '', totalPrice: '' },
      }
    );
  }
  return legacyOrders.length;
}

async function runSeed() {
  await connectDatabase();
  const migratedCount = await migrateLegacyDrinks();
  const migratedOrders = await migrateLegacyOrders();
  const result = await MenuItem.bulkWrite(
    INITIAL_MENU_ITEMS.map((item) => ({
      updateOne: {
        filter: { name: item.name },
        update: { $setOnInsert: item },
        upsert: true,
      },
    }))
  );

  const managerData = getDemoManager();
  if (managerData && !(await User.exists({ email: managerData.email }))) {
    await User.create(managerData);
    console.log(`[Seed] Manager account created: ${managerData.email}`);
  } else if (!managerData) {
    console.log('[Seed] Set DEMO_MANAGER_EMAIL and DEMO_MANAGER_PASSWORD to create a manager.');
  }
  console.log(
    `[Seed] Café menu ready (${result.upsertedCount} new items; ${migratedCount} legacy drinks and ${migratedOrders} legacy orders migrated).`
  );
}

runSeed()
  .catch((error) => {
    console.error('[Seed] Failed:', error.message);
    process.exitCode = 1;
  })
  .finally(disconnectDatabase);
