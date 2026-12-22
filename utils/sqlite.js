import path from 'node:path';

const DEFAULT_DB_PATH = path.resolve(process.cwd(), 'bean_and_byte.db');
const rawDbPath = process.env.SQLITE_DB_PATH
  ? path.resolve(process.cwd(), process.env.SQLITE_DB_PATH)
  : DEFAULT_DB_PATH;

// Ensure SQLite database file stays confined inside the project directory
const DB_PATH = rawDbPath.startsWith(process.cwd() + path.sep) ? rawDbPath : DEFAULT_DB_PATH;

let adapterInstance = null;

function createSqlite3Adapter(callback) {
  import('sqlite3').then(
    (sqlite3Mod) => {
      const sqlite3 = sqlite3Mod.default ?? sqlite3Mod;
      let db;
      try {
        db = new sqlite3.Database(DB_PATH, (err) => {
          if (err) {
            callback(err);
            return;
          }
          callback(null, {
            engine: 'sqlite3',
            run(sql, params = [], done) {
              if (typeof params === 'function') {
                done = params;
                params = [];
              }
              db.run(sql, params, function onRun(error) {
                if (error) done(error);
                else done(null, { lastID: this.lastID });
              });
            },
            get(sql, params = [], done) {
              db.get(sql, params, (error, row) => {
                if (error) done(error);
                else done(null, row);
              });
            },
            all(sql, params = [], done) {
              db.all(sql, params, (error, rows) => {
                if (error) done(error);
                else done(null, rows);
              });
            },
          });
        });
      } catch (error) {
        callback(error);
      }
    },
    callback
  );
}

function createNodeSqliteAdapter(callback) {
  const modName = 'node:sqlite';
  import(/* @vite-ignore */ modName).then(
    (nodeSqlite) => {
      try {
        const db = new nodeSqlite.DatabaseSync(DB_PATH);
        callback(null, {
          engine: 'node:sqlite',
          run(sql, params = [], done) {
            if (typeof params === 'function') {
              done = params;
              params = [];
            }
            try {
              if (params.length === 0) {
                db.exec(sql);
                done(null, { lastID: 0 });
                return;
              }
              const stmt = db.prepare(sql);
              const result = stmt.run(...params);
              done(null, { lastID: Number(result.lastInsertRowid) });
            } catch (error) {
              done(error);
            }
          },
          get(sql, params = [], done) {
            try {
              const stmt = db.prepare(sql);
              done(null, stmt.get(...params));
            } catch (error) {
              done(error);
            }
          },
          all(sql, params = [], done) {
            try {
              const stmt = db.prepare(sql);
              done(null, stmt.all(...params));
            } catch (error) {
              done(error);
            }
          },
        });
      } catch (error) {
        callback(error);
      }
    },
    callback
  );
}

function initializeAdapter(adapter, callback) {
  adapter.run('PRAGMA foreign_keys = ON', (error) => {
    if (error) return callback(error);
    adapter.run(
      `CREATE TABLE IF NOT EXISTS shift_logs (
        shift_id INTEGER PRIMARY KEY AUTOINCREMENT,
        barista_name TEXT NOT NULL,
        shift_date TEXT NOT NULL,
        opened_at TEXT NOT NULL,
        closed_at TEXT,
        opening_float REAL NOT NULL DEFAULT 5000.00,
        status TEXT NOT NULL DEFAULT 'Open'
      )`,
      (createShiftError) => {
        if (createShiftError) return callback(createShiftError);
        adapter.run(
          `CREATE TABLE IF NOT EXISTS pos_transactions (
            transaction_id INTEGER PRIMARY KEY AUTOINCREMENT,
            shift_id INTEGER NOT NULL,
            order_ref TEXT NOT NULL UNIQUE,
            customer_name TEXT NOT NULL,
            amount REAL NOT NULL CHECK (amount >= 0),
            payment_method TEXT NOT NULL,
            recorded_at TEXT NOT NULL,
            FOREIGN KEY (shift_id) REFERENCES shift_logs(shift_id) ON DELETE CASCADE
          )`,
          (createTransactionsError) => {
            if (createTransactionsError) return callback(createTransactionsError);
            const today = new Date().toISOString().slice(0, 10);
            adapter.get(
              'SELECT shift_id FROM shift_logs WHERE shift_date = ? ORDER BY shift_id DESC LIMIT 1',
              [today],
              (selectError, existingShift) => {
                if (selectError) return callback(selectError);
                if (existingShift) {
                  adapterInstance = adapter;
                  callback(null, adapter);
                  return;
                }
                adapter.run(
                  'INSERT INTO shift_logs (barista_name, shift_date, opened_at, opening_float, status) VALUES (?, ?, ?, ?, ?)',
                  ['Elena Vance', today, new Date().toISOString(), 5000.0, 'Open'],
                  (insertError) => {
                    if (insertError) return callback(insertError);
                    adapterInstance = adapter;
                    callback(null, adapter);
                  }
                );
              }
            );
          }
        );
      }
    );
  });
}

export function initSqlite(callback) {
  if (adapterInstance) {
    callback(null, adapterInstance);
    return;
  }

  createSqlite3Adapter((sqlite3Error, sqlite3Adapter) => {
    if (sqlite3Error) {
      createNodeSqliteAdapter((nodeSqliteError, nodeSqliteAdapter) => {
        if (nodeSqliteError) return callback(nodeSqliteError);
        console.log('[SQLite] Initialized bean_and_byte.db via built-in node:sqlite driver');
        initializeAdapter(nodeSqliteAdapter, callback);
      });
      return;
    }
    console.log('[SQLite] Initialized bean_and_byte.db via sqlite3 driver');
    initializeAdapter(sqlite3Adapter, callback);
  });
}

export function getActiveShiftId(callback) {
  initSqlite((initError, db) => {
    if (initError) return callback(initError);
    const today = new Date().toISOString().slice(0, 10);
    db.get(
      'SELECT shift_id FROM shift_logs WHERE shift_date = ? ORDER BY shift_id DESC LIMIT 1',
      [today],
      (selectError, row) => {
        if (selectError) return callback(selectError);
        if (row) return callback(null, row.shift_id);
        db.run(
          'INSERT INTO shift_logs (barista_name, shift_date, opened_at, opening_float, status) VALUES (?, ?, ?, ?, ?)',
          ['Elena Vance', today, new Date().toISOString(), 5000.0, 'Open'],
          (insertError, inserted) => {
            if (insertError) return callback(insertError);
            callback(null, inserted.lastID);
          }
        );
      }
    );
  });
}

export function recordPosTransaction(input, callback) {
  let orderRef;
  let customerName;
  let amount;
  let paymentMethod;
  try {
    ({
      orderRef,
      customerName,
      amount,
      paymentMethod = 'Card',
    } = input);
  } catch (error) {
    callback(error);
    return;
  }
  initSqlite((initError, db) => {
    if (initError) return callback(initError);
    getActiveShiftId((shiftError, shiftId) => {
      if (shiftError) return callback(shiftError);
      db.get(
        'SELECT transaction_id FROM pos_transactions WHERE order_ref = ?',
        [orderRef],
        (selectError, existing) => {
          if (selectError) return callback(selectError);
          if (existing) return callback(null, existing.transaction_id);
          let roundedAmount;
          try {
            roundedAmount = Number(Number(amount).toFixed(2));
          } catch (error) {
            callback(error);
            return;
          }
          db.run(
            `INSERT INTO pos_transactions (shift_id, order_ref, customer_name, amount, payment_method, recorded_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              shiftId,
              orderRef,
              customerName,
              roundedAmount,
              paymentMethod,
              new Date().toISOString(),
            ],
            (insertError, result) => {
              if (insertError) return callback(insertError);
              callback(null, result.lastID);
            }
          );
        }
      );
    });
  });
}

export function getDailyShiftSummaries(callback) {
  initSqlite((initError, db) => {
    if (initError) return callback(initError);
    db.all(
      `SELECT
         s.shift_id,
         s.barista_name,
         s.shift_date,
         s.status,
         COUNT(t.transaction_id) AS transaction_count,
         COALESCE(ROUND(SUM(t.amount), 2), 0) AS total_revenue,
         COALESCE(ROUND(SUM(CASE WHEN t.payment_method = 'Cash' THEN t.amount ELSE 0 END), 2), 0) AS cash_revenue,
         COALESCE(ROUND(SUM(CASE WHEN t.payment_method != 'Cash' THEN t.amount ELSE 0 END), 2), 0) AS card_revenue
       FROM shift_logs s
       INNER JOIN pos_transactions t ON s.shift_id = t.shift_id
       GROUP BY s.shift_id, s.barista_name, s.shift_date, s.status
       ORDER BY s.shift_date DESC, s.shift_id DESC`,
      [],
      callback
    );
  });
}

export function getTodayLedgerStats(callback) {
  initSqlite((initError, db) => {
    if (initError) return callback(initError);
    const today = new Date().toISOString().slice(0, 10);
    db.get(
      'SELECT shift_id, barista_name, shift_date FROM shift_logs WHERE shift_date = ? ORDER BY shift_id DESC LIMIT 1',
      [today],
      (shiftError, shift) => {
        if (shiftError) return callback(shiftError);
        db.get(
          `SELECT
             COALESCE(ROUND(SUM(t.amount), 2), 0) AS total_revenue,
             COUNT(t.transaction_id) AS transaction_count
           FROM shift_logs s
           INNER JOIN pos_transactions t ON s.shift_id = t.shift_id
           WHERE s.shift_date = ?`,
          [today],
          (statsError, stats) => {
            if (statsError) return callback(statsError);
            callback(null, {
              shiftId: shift?.shift_id ?? 1,
              baristaName: shift?.barista_name ?? 'Elena Vance',
              shiftDate: shift?.shift_date ?? today,
              dailyRevenue: stats?.total_revenue ?? 0,
              transactionCount: stats?.transaction_count ?? 0,
            });
          }
        );
      }
    );
  });
}

export function getRecentTransactions(limit = 15, callback) {
  initSqlite((initError, db) => {
    if (initError) return callback(initError);
    db.all(
      `SELECT
         t.transaction_id,
         t.shift_id,
         t.order_ref,
         t.customer_name,
         t.amount,
         t.payment_method,
         t.recorded_at,
         s.barista_name,
         s.shift_date
       FROM pos_transactions t
       INNER JOIN shift_logs s ON t.shift_id = s.shift_id
       ORDER BY t.transaction_id DESC
       LIMIT ?`,
      [limit],
      callback
    );
  });
}
