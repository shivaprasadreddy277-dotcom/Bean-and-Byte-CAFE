const { Transform, Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const zlib = require('node:zlib');
const { validationResult } = require('express-validator');
const { Order } = require('../models/Order');
const { PosTransaction } = require('../models/PosTransaction');
const { ShiftRecord } = require('../models/ShiftRecord');
const { sendError, sendSuccess } = require('../utils/response');

function dayStart() {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function validateRequest(req, res) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return true;
  sendError(res, 400, errors.array()[0].msg, errors.array());
  return false;
}

function formatShift(record) {
  const filename = `shift-${record._id}.txt`;
  const content = [
    'BEAN & BYTE CAFE - SHIFT RECORD',
    `Date: ${record.shiftDate}`,
    `Manager: ${record.managerName}`,
    `Status: ${record.status}`,
    `Opened: ${record.openedAt.toISOString()}`,
    `Closed: ${record.closedAt ? record.closedAt.toISOString() : 'Open'}`,
    `Opening cash: INR ${Number(record.openingCash || 0).toFixed(2)}`,
    `Closing cash: ${record.closingCash == null ? 'Not recorded' : `INR ${Number(record.closingCash).toFixed(2)}`}`,
    `Notes: ${record.notes || 'None'}`,
  ].join('\n');
  return {
    ...record.toObject(),
    filename,
    content,
    byteLength: Buffer.byteLength(content),
    savedAt: record.updatedAt,
  };
}

async function getDashboardSummary(_req, res, next) {
  try {
    const today = dayStart();
    const [
      totalOrders,
      completedOrders,
      pendingOrders,
      todayCompleted,
      statusRows,
      popularItems,
      shifts,
      recentTransactions,
    ] = await Promise.all([
      Order.countDocuments(),
      Order.countDocuments({ status: 'Completed' }),
      Order.countDocuments({ status: { $in: ['Pending', 'Confirmed', 'Preparing'] } }),
      Order.aggregate([
        { $match: { status: 'Completed', createdAt: { $gte: today } } },
        { $group: { _id: null, sales: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
      ]),
      Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Order.aggregate([
        { $match: { status: 'Completed' } },
        { $unwind: '$items' },
        { $group: { _id: '$items.productName', quantity: { $sum: '$items.quantity' }, sales: { $sum: { $multiply: ['$items.unitPrice', '$items.quantity'] } } } },
        { $sort: { quantity: -1 } },
        { $limit: 5 },
      ]),
      ShiftRecord.find().sort({ createdAt: -1 }).limit(7),
      PosTransaction.find().sort({ createdAt: -1 }).limit(12).lean(),
    ]);

    const statuses = ['Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled'];
    const statusCounts = {};
    statuses.forEach(function initializeStatusCount(status) {
      statusCounts[status] = 0;
    });
    for (const row of statusRows) statusCounts[row._id] = row.count;

    const transactionByDate = await PosTransaction.aggregate([
      { $lookup: {
        from: Order.collection.name,
        localField: 'order',
        foreignField: '_id',
        as: 'orderRecord',
      } },
      { $unwind: '$orderRecord' },
      { $match: { 'orderRecord.status': 'Completed' } },
      { $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        count: { $sum: 1 },
        total: { $sum: '$amount' },
        cash: { $sum: { $cond: [{ $eq: ['$paymentMethod', 'Cash'] }, '$amount', 0] } },
        card: { $sum: { $cond: [{ $ne: ['$paymentMethod', 'Cash'] }, '$amount', 0] } },
      } },
    ]);
    const totalsByDate = new Map(transactionByDate.map(function getDateEntry(row) {
      return [row._id, row];
    }));
    const shiftSummaries = shifts.map(function createShiftSummary(shift) {
      const totals = totalsByDate.get(shift.shiftDate) || {};
      return {
        shift_id: String(shift._id),
        shift_date: shift.shiftDate,
        barista_name: shift.managerName,
        transaction_count: totals.count || 0,
        cash_revenue: Number((totals.cash || 0).toFixed(2)),
        card_revenue: Number((totals.card || 0).toFixed(2)),
        total_revenue: Number((totals.total || 0).toFixed(2)),
      };
    });
    const activeShift = shifts.find(function isOpenShift(shift) {
      return shift.status === 'Open';
    });
    const dailySales = todayCompleted[0] || { sales: 0, count: 0 };
    const totalSales = await Order.aggregate([
      { $match: { status: 'Completed' } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } },
    ]);

    sendSuccess(res, 200, {
      totalOrders,
      totalSales: Number((totalSales[0]?.total || 0).toFixed(2)),
      todaySales: Number((dailySales.sales || 0).toFixed(2)),
      dailyRevenue: Number((dailySales.sales || 0).toFixed(2)),
      posTransactionCount: dailySales.count || 0,
      pendingOrders,
      completedOrders,
      activeQueue: pendingOrders + statusCounts.Ready,
      statusCounts,
      popularItems: popularItems.map(function formatPopularItem(item) {
        return {
          name: item._id,
          quantity: item.quantity,
          sales: Number(item.sales.toFixed(2)),
        };
      }),
      activeShift: {
        shiftId: activeShift ? String(activeShift._id) : null,
        shiftDate: activeShift?.shiftDate || new Date().toISOString().slice(0, 10),
        baristaName: activeShift?.managerName || 'No open shift',
      },
      shiftSummaries,
      recentTransactions: recentTransactions.map(function formatTransaction(transaction) {
        return {
          ...transaction,
          transaction_id: String(transaction._id),
          order_ref: transaction.orderNumber,
          customer_name: transaction.customerName,
          payment_method: transaction.paymentMethod,
          recorded_at: transaction.createdAt,
        };
      }),
      currency: 'INR',
      dataMode: 'MongoDB',
    }, 'Dashboard summary fetched.');
  } catch (error) {
    next(error);
  }
}

async function listShiftLogs(_req, res, next) {
  try {
    const shifts = await ShiftRecord.find().sort({ createdAt: -1 }).limit(25);
    sendSuccess(res, 200, shifts.map(formatShift), 'Shift records retrieved.');
  } catch (error) {
    next(error);
  }
}

async function saveShiftLog(req, res, next) {
  if (!validateRequest(req, res)) return;
  try {
    const body = req.body ?? {};
    const now = new Date();
    const shift = await ShiftRecord.create({
      manager: req.user.id,
      managerName: req.user.name,
      shiftDate: body.shiftDate || now.toISOString().slice(0, 10),
      openedAt: body.openedAt || now,
      closedAt: now,
      openingCash: Number(body.openingCash) || 0,
      closingCash: body.closingCash == null ? null : Number(body.closingCash),
      notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 1000) : '',
      status: 'Closed',
    });
    sendSuccess(res, 201, formatShift(shift), 'Shift record saved.');
  } catch (error) {
    next(error);
  }
}

async function createShift(req, res, next) {
  if (!validateRequest(req, res)) return;
  try {
    const body = req.body ?? {};
    const openShift = await ShiftRecord.findOne({ manager: req.user.id, status: 'Open' });
    if (openShift) {
      sendError(res, 409, 'Close your current shift before starting another.');
      return;
    }
    const shift = await ShiftRecord.create({
      manager: req.user.id,
      managerName: req.user.name,
      shiftDate: body.shiftDate || new Date().toISOString().slice(0, 10),
      openingCash: Number(body.openingCash) || 0,
      notes: typeof body.notes === 'string' ? body.notes.trim() : '',
    });
    sendSuccess(res, 201, formatShift(shift), 'Shift started.');
  } catch (error) {
    next(error);
  }
}

async function closeShift(req, res, next) {
  if (!validateRequest(req, res)) return;
  try {
    const body = req.body ?? {};
    const shift = await ShiftRecord.findByIdAndUpdate(
      req.params.id,
      {
        status: 'Closed',
        closedAt: new Date(),
        ...(body.closingCash === undefined ? {} : { closingCash: Number(body.closingCash) }),
      },
      { new: true, runValidators: true }
    );
    if (!shift) {
      sendError(res, 404, 'Shift record not found.');
      return;
    }
    sendSuccess(res, 200, formatShift(shift), 'Shift closed.');
  } catch (error) {
    next(error);
  }
}

async function exportSalesGzip(_req, res, next) {
  res.setHeader('Content-Type', 'application/gzip');
  res.setHeader('Content-Disposition', 'attachment; filename="bean-and-byte-sales.csv.gz"');
  const source = Readable.from((async function* salesRows() {
    yield 'order_number,customer_name,status,total_amount,payment_method,payment_status,item_count,items_summary,created_at\n';
    const cursor = Order.find({ status: 'Completed' })
      .sort({ createdAt: -1 })
      .lean()
      .cursor();
    for await (const order of cursor) {
      const itemCount = order.items.reduce(function addQuantity(count, item) {
        return count + item.quantity;
      }, 0);
      const summary = order.items
        .map(function formatItem(item) {
          return `${item.quantity}x ${item.productName}`;
        })
        .join(' | ');
      yield [
        order.orderNumber,
        order.customerName,
        order.status,
        Number(order.totalAmount).toFixed(2),
        order.paymentMethod,
        order.paymentStatus,
        itemCount,
        summary,
        order.createdAt.toISOString(),
      ].map(csvCell).join(',') + '\n';
    }
  })());
  const csvTransform = new Transform({
    writableObjectMode: true,
    transform(chunk, _encoding, callback) {
      callback(null, Buffer.from(String(chunk), 'utf8'));
    },
  });
  try {
    await pipeline(source, csvTransform, zlib.createGzip(), res);
  } catch (error) {
    console.error('[Sales Export] Stream failed:', error.message);
    if (!res.headersSent) next(error);
    else if (!res.destroyed) res.destroy(error);
  }
}

module.exports = {
  getDashboardSummary,
  listShiftLogs,
  saveShiftLog,
  createShift,
  closeShift,
  exportSalesGzip,
};
