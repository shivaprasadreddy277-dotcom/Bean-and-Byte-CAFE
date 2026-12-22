import mongoose from 'mongoose';
import { Drink } from '../models/Drink.js';
import { Order } from '../models/Order.js';
import { User } from '../models/User.js';
import { memoryStore } from './memoryStore.js';
import { DEMO_USERS, INITIAL_DRINKS } from './seedData.js';
import { initSqlite, recordPosTransaction } from './sqlite.js';

let usingMongo = false;

const USD_TO_INR_RATE = 85;
const MILK_UPCHARGE_INR = {
  'Whole Milk': 0,
  'Skim Milk': 0,
  'No Milk': 0,
  'Oat Milk': 60,
  'Almond Milk': 60,
  'Coconut Milk': 60,
};
const EXTRA_SHOT_INR = 80;
const SYRUP_INR = 45;

function fromPromise(promise, callback) {
  promise.then(
    (result) => callback(null, result),
    (error) => callback(error)
  );
}

function eachSeries(items, iteratee, callback) {
  let index = 0;
  const next = (error) => {
    if (error) return callback(error);
    if (index >= items.length) return callback(null);
    const item = items[index++];
    iteratee(item, next);
  };
  next(null);
}

export function isUsingMongo() {
  return usingMongo;
}

export function connectDatabases(callback) {
  // Always initialize SQLite POS & shift ledger first
  initSqlite((sqliteError) => {
    if (sqliteError) return callback(sqliteError);
    const mongoUri = process.env.MONGODB_URI?.trim();
    if (mongoUri) {
      fromPromise(
        mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 4000 }),
        (connectError) => {
          if (connectError) {
            fallbackToMemory(connectError);
            return;
          }
          usingMongo = true;
          console.log('[DB] Connected to MongoDB via Mongoose');
          seedAndMigrateMongo((seedError) => {
            if (seedError) fallbackToMemory(seedError);
            else callback(null);
          });
        }
      );
      return;
    }

    console.log('[DB] No MONGODB_URI provided; using built-in Mongoose-compatible in-memory store.');
    usingMongo = false;
    seedMemoryIfEmpty(callback);
  });

  function fallbackToMemory(err) {
    console.warn(
      '[DB] Could not reach MONGODB_URI; falling back to Mongoose-compatible in-memory store:',
      err instanceof Error ? err.message : err
    );
    usingMongo = false;
    seedMemoryIfEmpty(callback);
  }
}

function migrateMongoToInr(callback) {
  const seedPriceByName = new Map(
    INITIAL_DRINKS.map((drink) => [drink.name.toLowerCase(), drink.price])
  );

  fromPromise(Drink.find(), (drinksError, existingDrinks) => {
    if (drinksError) return callback(drinksError);
    let migratedDrinks = 0;
    eachSeries(
      existingDrinks,
      (drink, nextDrink) => {
        if (drink.price >= 20) return nextDrink(null);
        const mapped = seedPriceByName.get(drink.name.toLowerCase());
        const inrPrice = mapped ?? Math.max(20, Math.round((drink.price * USD_TO_INR_RATE) / 5) * 5);
        fromPromise(
          Drink.updateOne({ _id: drink._id }, { $set: { price: inrPrice } }),
          (updateError) => {
            if (updateError) return nextDrink(updateError);
            migratedDrinks += 1;
            nextDrink(null);
          }
        );
      },
      (migrationError) => {
        if (migrationError) return callback(migrationError);
        fromPromise(Drink.find(), (updatedDrinksError, updatedDrinks) => {
          if (updatedDrinksError) return callback(updatedDrinksError);
          const drinkPriceMap = new Map(updatedDrinks.map((d) => [String(d._id), d.price]));
          const drinkNamePriceMap = new Map(updatedDrinks.map((d) => [d.name.toLowerCase(), d.price]));
          fromPromise(Order.find(), (ordersError, existingOrders) => {
            if (ordersError) return callback(ordersError);
            let migratedOrders = 0;
            initSqlite((sqliteError, sqlite) => {
              if (sqliteError) return callback(sqliteError);

              eachSeries(
                existingOrders,
                (order, nextOrder) => {
                  const hasUsdItem = order.items.some((item) => item.unitPrice < 20);
                  const completeOrder = () => {
                    const finalOrderTotal =
                      order.totalPrice < 20 || hasUsdItem
                        ? Number(
                            order.items
                              .reduce((acc, item) => {
                                const base =
                                  drinkPriceMap.get(String(item.drink)) ??
                                  drinkNamePriceMap.get(String(item.name).toLowerCase()) ??
                                  seedPriceByName.get(String(item.name).toLowerCase()) ??
                                  Math.max(20, Math.round((item.unitPrice * USD_TO_INR_RATE) / 5) * 5);
                                const milk = item.customizations?.milk ?? 'Whole Milk';
                                const milkFee = MILK_UPCHARGE_INR[milk] ?? 0;
                                const shotFee = item.customizations?.extraShot ? EXTRA_SHOT_INR : 0;
                                const syrupFee = (item.customizations?.syrups?.length ?? 0) * SYRUP_INR;
                                return acc + (base + milkFee + shotFee + syrupFee) * item.quantity;
                              }, 0)
                              .toFixed(2)
                          )
                        : order.totalPrice;
                    recordPosTransaction({
                      orderRef: order.orderNumber,
                      customerName: order.customerName,
                      amount: finalOrderTotal,
                      paymentMethod: order.orderNumber === 'BB-1042' ? 'Cash' : 'Card',
                    }, nextOrder);
                  };

                  if (order.totalPrice >= 20 && !hasUsdItem) {
                    completeOrder();
                    return;
                  }

                  let newTotal = 0;
                  const newItems = order.items.map((item) => {
                    const base =
                      drinkPriceMap.get(String(item.drink)) ??
                      drinkNamePriceMap.get(String(item.name).toLowerCase()) ??
                      seedPriceByName.get(String(item.name).toLowerCase()) ??
                      Math.max(20, Math.round((item.unitPrice * USD_TO_INR_RATE) / 5) * 5);
                    const milk = item.customizations?.milk ?? 'Whole Milk';
                    const milkFee = MILK_UPCHARGE_INR[milk] ?? 0;
                    const shotFee = item.customizations?.extraShot ? EXTRA_SHOT_INR : 0;
                    const syrupFee = (item.customizations?.syrups?.length ?? 0) * SYRUP_INR;
                    const unitPrice = Number((base + milkFee + shotFee + syrupFee).toFixed(2));
                    newTotal += unitPrice * item.quantity;
                    return {
                      drink: item.drink,
                      name: item.name,
                      quantity: item.quantity,
                      unitPrice,
                      customizations: item.customizations,
                    };
                  });
                  const roundedTotal = Number(newTotal.toFixed(2));
                  fromPromise(
                    Order.updateOne(
                      { _id: order._id },
                      { $set: { items: newItems, totalPrice: roundedTotal } }
                    ),
                    (updateOrderError) => {
                      if (updateOrderError) return nextOrder(updateOrderError);
                      sqlite.run(
                        'UPDATE pos_transactions SET amount = ? WHERE order_ref = ?',
                        [roundedTotal, order.orderNumber],
                        (sqliteUpdateError) => {
                          if (sqliteUpdateError) return nextOrder(sqliteUpdateError);
                          migratedOrders += 1;
                          completeOrder();
                        }
                      );
                    }
                  );
                },
                (ordersMigrationError) => {
                  if (ordersMigrationError) return callback(ordersMigrationError);
                  sqlite.run(
                    'UPDATE pos_transactions SET amount = ROUND(amount * ?, 0) WHERE amount < 20',
                    [USD_TO_INR_RATE],
                    (transactionsUpdateError) => {
                      if (transactionsUpdateError) return callback(transactionsUpdateError);
                      sqlite.run(
                        'UPDATE shift_logs SET opening_float = 5000.00 WHERE opening_float < 500',
                        [],
                        (shiftUpdateError) => {
                          if (shiftUpdateError) return callback(shiftUpdateError);
                          if (migratedDrinks > 0 || migratedOrders > 0) {
                            console.log(
                              `[DB] Migrated ${migratedDrinks} drinks and ${migratedOrders} orders from USD to INR (₹).`
                            );
                          }
                          callback(null);
                        }
                      );
                    }
                  );
                }
              );
            });
          });
        });
      }
    );
  });
}

function seedAndMigrateMongo(callback) {
  fromPromise(User.countDocuments(), (userCountError, userCount) => {
    if (userCountError) return callback(userCountError);
    fromPromise(User.findOne({ email: DEMO_USERS.customer.email }), (customerError, foundCustomer) => {
      if (customerError) return callback(customerError);
      let customerDoc = foundCustomer;
      const ensureUsers = (done) => {
        if (userCount !== 0 && customerDoc) return done(null);
        const ensureManager = () => {
          fromPromise(
            User.findOne({ email: DEMO_USERS.manager.email }),
            (managerFindError, existingManager) => {
              if (managerFindError) return done(managerFindError);
              if (existingManager) return done(null);
              fromPromise(User.create(DEMO_USERS.manager), done);
            }
          );
        };
        if (customerDoc) {
          ensureManager();
          return;
        }
        fromPromise(User.create(DEMO_USERS.customer), (createCustomerError, createdCustomer) => {
          if (createCustomerError) return done(createCustomerError);
          customerDoc = createdCustomer;
          ensureManager();
        });
      };

      ensureUsers((usersSeedError) => {
        if (usersSeedError) return callback(usersSeedError);
        fromPromise(Drink.countDocuments(), (drinkCountError, drinkCount) => {
          if (drinkCountError) return callback(drinkCountError);
          const ensureDrinks = (done) => {
            if (drinkCount !== 0) return done(null);
            fromPromise(Drink.insertMany(INITIAL_DRINKS), (insertError) => done(insertError));
          };
          ensureDrinks((drinksSeedError) => {
            if (drinksSeedError) return callback(drinksSeedError);
            fromPromise(Order.countDocuments(), (orderCountError, orderCount) => {
              if (orderCountError) return callback(orderCountError);
              const seedSampleOrders = (done) => {
                if (orderCount !== 0 || !customerDoc) return done(null);
                fromPromise(Drink.find().limit(5), (findDrinksError, drinks) => {
                  if (findDrinksError) return done(findDrinksError);
                  if (drinks.length < 3) return done(null);
                  const sampleOrders = [
                    {
                      orderNumber: 'BB-1041',
                      user: customerDoc._id,
                      customerName: customerDoc.name,
                      items: [{
                        drink: drinks[0]._id,
                        name: drinks[0].name,
                        quantity: 1,
                        unitPrice: Number((drinks[0].price + 140).toFixed(2)),
                        customizations: { milk: 'Oat Milk', extraShot: true, syrups: [] },
                      }],
                      totalPrice: Number((drinks[0].price + 140).toFixed(2)),
                      status: 'Completed',
                      notes: 'Extra hot please',
                    },
                    {
                      orderNumber: 'BB-1042',
                      user: customerDoc._id,
                      customerName: customerDoc.name,
                      items: [{
                        drink: drinks[1]._id,
                        name: drinks[1].name,
                        quantity: 2,
                        unitPrice: Number((drinks[1].price + 105).toFixed(2)),
                        customizations: { milk: 'Oat Milk', extraShot: false, syrups: ['Vanilla'] },
                      }],
                      totalPrice: Number(((drinks[1].price + 105) * 2).toFixed(2)),
                      status: 'Ready',
                      notes: 'Light ice on both',
                    },
                    {
                      orderNumber: 'BB-1043',
                      user: customerDoc._id,
                      customerName: 'Daniel Park',
                      items: [
                        {
                          drink: drinks[2]._id,
                          name: drinks[2].name,
                          quantity: 1,
                          unitPrice: drinks[2].price,
                          customizations: { milk: 'No Milk', extraShot: false, syrups: [] },
                        },
                        {
                          drink: drinks[4]?._id ?? drinks[0]._id,
                          name: drinks[4]?.name ?? drinks[0].name,
                          quantity: 1,
                          unitPrice: drinks[4]?.price ?? drinks[0].price,
                          customizations: { milk: 'Whole Milk', extraShot: false, syrups: [] },
                        },
                      ],
                      totalPrice: Number((drinks[2].price + (drinks[4]?.price ?? drinks[0].price)).toFixed(2)),
                      status: 'Brewing',
                      notes: '',
                    },
                  ];
                  fromPromise(Order.insertMany(sampleOrders), (insertOrdersError) => {
                    if (insertOrdersError) return done(insertOrdersError);
                    eachSeries(
                      sampleOrders,
                      (ord, nextOrder) => recordPosTransaction({
                        orderRef: ord.orderNumber,
                        customerName: ord.customerName,
                        amount: ord.totalPrice,
                        paymentMethod: ord.orderNumber === 'BB-1042' ? 'Cash' : 'Card',
                      }, nextOrder),
                      done
                    );
                  });
                });
              };
              seedSampleOrders((sampleOrdersError) => {
                if (sampleOrdersError) return callback(sampleOrdersError);
                migrateMongoToInr(callback);
              });
            });
          });
        });
      });
    });
  });
}

function seedMemoryIfEmpty(callback) {
  if (memoryStore.users.length > 0) {
    callback(null);
    return;
  }

  memoryStore.createUser(DEMO_USERS.customer, (customerError, customer) => {
    if (customerError) return callback(customerError);
    memoryStore.createUser(DEMO_USERS.manager, (managerError) => {
      if (managerError) return callback(managerError);
      try {
        for (const drink of INITIAL_DRINKS) {
          memoryStore.createDrink(drink);
        }
      } catch (error) {
        callback(error);
        return;
      }

      const drinks = memoryStore.drinks;
      const now = Date.now();
      // Oat Milk (+₹60), Extra shot (+₹80), Syrup (+₹45)
      const sampleOrders = [
        {
          orderNumber: 'BB-1041',
          user: customer._id,
          customerName: customer.name,
          items: [{
            drink: drinks[0]._id,
            name: drinks[0].name,
            quantity: 1,
            unitPrice: Number((drinks[0].price + 140).toFixed(2)),
            customizations: { milk: 'Oat Milk', extraShot: true, syrups: [] },
          }],
          totalPrice: Number((drinks[0].price + 140).toFixed(2)),
          status: 'Completed',
          notes: 'Extra hot please',
          createdAt: new Date(now - 95 * 60 * 1000),
        },
        {
          orderNumber: 'BB-1042',
          user: customer._id,
          customerName: customer.name,
          items: [{
            drink: drinks[1]._id,
            name: drinks[1].name,
            quantity: 2,
            unitPrice: Number((drinks[1].price + 105).toFixed(2)),
            customizations: { milk: 'Oat Milk', extraShot: false, syrups: ['Vanilla'] },
          }],
          totalPrice: Number(((drinks[1].price + 105) * 2).toFixed(2)),
          status: 'Ready',
          notes: 'Light ice on both',
          createdAt: new Date(now - 24 * 60 * 1000),
        },
        {
          orderNumber: 'BB-1043',
          user: customer._id,
          customerName: 'Daniel Park',
          items: [
            {
              drink: drinks[2]._id,
              name: drinks[2].name,
              quantity: 1,
              unitPrice: drinks[2].price,
              customizations: { milk: 'No Milk', extraShot: false, syrups: [] },
            },
            {
              drink: drinks[4]._id,
              name: drinks[4].name,
              quantity: 1,
              unitPrice: drinks[4].price,
              customizations: { milk: 'Whole Milk', extraShot: false, syrups: [] },
            },
          ],
          totalPrice: Number((drinks[2].price + drinks[4].price).toFixed(2)),
          status: 'Brewing',
          notes: '',
          createdAt: new Date(now - 10 * 60 * 1000),
        },
        {
          orderNumber: 'BB-1044',
          user: customer._id,
          customerName: customer.name,
          items: [{
            drink: drinks[3]._id,
            name: drinks[3].name,
            quantity: 1,
            unitPrice: Number((drinks[3].price + 45).toFixed(2)),
            customizations: { milk: 'No Milk', extraShot: false, syrups: ['Honey'] },
          }],
          totalPrice: Number((drinks[3].price + 45).toFixed(2)),
          status: 'Pending',
          notes: 'Orange twist on the side',
          createdAt: new Date(now - 3 * 60 * 1000),
        },
      ];

      try {
        for (const ord of sampleOrders) {
          memoryStore.createOrder(ord);
        }
      } catch (error) {
        callback(error);
        return;
      }
      eachSeries(
        sampleOrders,
        (ord, nextOrder) => recordPosTransaction({
          orderRef: ord.orderNumber,
          customerName: ord.customerName,
          amount: ord.totalPrice,
          paymentMethod: ord.orderNumber === 'BB-1042' ? 'Cash' : 'Card',
        }, nextOrder),
        callback
      );
    });
  });
}
