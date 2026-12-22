import 'dotenv/config';
import mongoose from 'mongoose';
import { Drink } from '../models/Drink.js';
import { User } from '../models/User.js';
import { DEMO_USERS, INITIAL_DRINKS } from './seedData.js';
import { initSqlite, recordPosTransaction } from './sqlite.js';

function runSeed(callback) {
  const mongoUri = process.env.MONGODB_URI?.trim();
  if (!mongoUri) {
    console.log('MONGODB_URI is not set. The server auto-seeds the built-in store and SQLite ledger on startup.');
    initSqlite((sqliteError) => {
      if (sqliteError) return callback(sqliteError);
      recordPosTransaction({
        orderRef: 'BB-SEED-001',
        customerName: DEMO_USERS.customer.name,
        amount: 560.0,
        paymentMethod: 'Card',
      }, (transactionError) => {
        if (transactionError) return callback(transactionError);
        console.log('SQLite bean_and_byte.db initialized and seeded (INR).');
        callback(null);
      });
    });
    return;
  }

  const finishWithDisconnect = (error) => {
    mongoose.disconnect().then(
      () => callback(error),
      (disconnectError) => callback(disconnectError)
    );
  };

  mongoose.connect(mongoUri).then(
    () => {
      initSqlite((sqliteError) => {
        if (sqliteError) return finishWithDisconnect(sqliteError);
        User.deleteMany({}).then(
          () => {
            Drink.deleteMany({}).then(
              () => {
                User.create(DEMO_USERS.customer).then(
                  (customer) => {
                    User.create(DEMO_USERS.manager).then(
                      (manager) => {
                        Drink.insertMany(INITIAL_DRINKS).then(
                          (drinks) => {
                            console.log(`Seeded ${drinks.length} drinks (INR) and 2 demo users:`);
                            console.log(`  Customer: ${customer.email}`);
                            console.log(`  Manager:  ${manager.email}`);
                            finishWithDisconnect(null);
                          },
                          finishWithDisconnect
                        );
                      },
                      finishWithDisconnect
                    );
                  },
                  finishWithDisconnect
                );
              },
              finishWithDisconnect
            );
          },
          finishWithDisconnect
        );
      });
    },
    finishWithDisconnect
  );
}

runSeed((err) => {
  if (err) {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  }
});
