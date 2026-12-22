import { useCallback, useEffect, useState } from 'react';
import {
  Download,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../api.js';
import { DRINK_CATEGORIES, formatINR, formatINRExact } from '../constants.js';

const STATUS_STYLE = {
  Pending: 'bg-[#FEF3C7] text-[#92400E]',
  Confirmed: 'bg-[#DBEAFE] text-[#1E40AF]',
  Preparing: 'bg-[#DBEAFE] text-[#1E40AF]',
  Ready: 'bg-[#DCFCE7] text-[#166534]',
  Completed: 'bg-[#F4F4F5] text-[#3F3F46]',
  Cancelled: 'bg-[#FEE2E2] text-[#991B1B]',
};

const NEXT_STATUS = {
  Pending: 'Confirmed',
  Confirmed: 'Preparing',
  Preparing: 'Ready',
  Ready: 'Completed',
};

const EMPTY_FORM = {
  id: null,
  name: '',
  description: '',
  category: 'Coffee & Beverages',
  price: '240',
  isIced: false,
  tags: '',
  inStock: true,
  imageUrl: '',
  tastingNotes: '',
  sizeOz: '12',
};

export function ManagerDashboard({ token, drinks, onDrinksChanged, onToast }) {
  const [tab, setTab] = useState('overview');
  const [summary, setSummary] = useState(null);
  const [orders, setOrders] = useState([]);
  const [shiftLogs, setShiftLogs] = useState([]);
  const [selectedLog, setSelectedLog] = useState(null);
  const [queueFilter, setQueueFilter] = useState('All');
  const [menuSearch, setMenuSearch] = useState('');
  const [menuCategory, setMenuCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [savingLog, setSavingLog] = useState(false);
  const [shiftBusy, setShiftBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  // Drink editor modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [savingDrink, setSavingDrink] = useState(false);

  const loadDashboard = useCallback((callback = () => {}) => {
    setLoading(true);
    let remaining = 3;
    let firstError = null;
    let sumRes;
    let ordRes;
    let logsRes;
    const finishRequest = (error, result, key) => {
      if (error && !firstError) firstError = error;
      if (!error) {
        if (key === 'summary') sumRes = result;
        if (key === 'orders') ordRes = result;
        if (key === 'logs') logsRes = result;
      }
      remaining -= 1;
      if (remaining > 0) return;

      if (firstError) {
        onToast(
          firstError instanceof Error ? firstError.message : 'Failed to load dashboard data.',
          'error'
        );
        setLoading(false);
        callback(firstError);
        return;
      }
      setSummary(sumRes.data);
      setOrders(ordRes.data);
      setShiftLogs(logsRes.data);
      setLoading(false);
      callback(null, { summary: sumRes, orders: ordRes, logs: logsRes });
    };

    api.fetchDashboardSummary(token, (error, result) =>
      finishRequest(error, result, 'summary')
    );
    api.fetchAllOrders(token, undefined, (error, result) =>
      finishRequest(error, result, 'orders')
    );
    api.fetchShiftLogs(token, (error, result) => finishRequest(error, result, 'logs'));
  }, [token, onToast]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleAdvanceStatus = (orderId, status, callback = () => {}) => {
    setUpdatingOrderId(orderId);
    api.updateOrderStatus(token, orderId, status, (err) => {
      if (err) {
        onToast(err instanceof Error ? err.message : 'Status update failed.', 'error');
        setUpdatingOrderId(null);
        callback(err);
        return;
      }
      onToast(`Order moved to ${status}.`, 'success');
      loadDashboard((loadError, result) => {
        setUpdatingOrderId(null);
        callback(loadError, result);
      });
    });
  };

  const handleSaveShiftLog = (callback = () => {}) => {
    setSavingLog(true);
    api.saveShiftLog(token, (err, res) => {
      if (err) {
        onToast(err instanceof Error ? err.message : 'Failed to save shift log.', 'error');
        setSavingLog(false);
        callback(err);
        return;
      }
      setShiftLogs((prev) => [res.data, ...prev]);
      setSelectedLog(res.data);
      onToast(`Saved ${res.data.filename}`, 'success');
      setSavingLog(false);
      callback(null, res);
    });
  };

  const handleShiftToggle = () => {
    setShiftBusy(true);
    const activeShiftId = summary?.activeShift?.shiftId;
    const finish = (error) => {
      if (error) {
        onToast(error instanceof Error ? error.message : 'Shift update failed.', 'error');
        setShiftBusy(false);
        return;
      }
      onToast(activeShiftId ? 'Shift closed.' : 'Shift started.', 'success');
      loadDashboard(() => setShiftBusy(false));
    };
    if (activeShiftId) {
      api.closeShift(token, activeShiftId, {}, finish);
    } else {
      api.startShift(token, { openingCash: 0 }, finish);
    }
  };

  const handleExportGzip = (callback = () => {}) => {
    setExporting(true);
    api.downloadSalesGzip(token, (err, result) => {
      if (err) {
        onToast(err instanceof Error ? err.message : 'Export failed.', 'error');
        setExporting(false);
        callback(err);
        return;
      }
      onToast('Downloaded bean-and-byte-sales.csv.gz', 'success');
      setExporting(false);
      callback(null, result);
    });
  };

  const openCreateDrink = () => {
    setForm(EMPTY_FORM);
    setEditorOpen(true);
  };

  const openEditDrink = (drink) => {
    setForm({
      id: drink._id,
      name: drink.name,
      description: drink.description,
      category: drink.category,
      price: String(drink.price),
      isIced: drink.isIced,
      tags: drink.tags.join(', '),
      inStock: drink.inStock,
      imageUrl: drink.imageUrl,
      tastingNotes: drink.tastingNotes ?? '',
      sizeOz: String(drink.sizeOz ?? 12),
    });
    setEditorOpen(true);
  };

  const handleSubmitDrink = (e, callback = () => {}) => {
    e.preventDefault();
    setSavingDrink(true);
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      category: form.category,
      price: Number(form.price),
      isIced: form.isIced,
      tags: form.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      inStock: form.inStock,
      imageUrl: form.imageUrl.trim(),
      tastingNotes: form.tastingNotes.trim(),
      sizeOz: Number(form.sizeOz) || 12,
    };
    const handleSave = (err, result) => {
      if (err) {
        onToast(err instanceof Error ? err.message : 'Unable to save drink.', 'error');
        setSavingDrink(false);
        callback(err);
        return;
      }
      onToast(
        `${form.id ? 'Updated' : 'Added'} ${payload.name}${form.id ? '.' : ' to the menu.'}`,
        'success'
      );
      setEditorOpen(false);
      onDrinksChanged((refreshError) => {
        if (refreshError) {
          onToast(
            refreshError instanceof Error ? refreshError.message : 'Unable to refresh menu.',
            'error'
          );
        }
        setSavingDrink(false);
        callback(refreshError, result);
      });
    };

    if (form.id) {
      api.updateDrink(token, form.id, payload, handleSave);
    } else {
      api.createDrink(token, payload, handleSave);
    }
  };

  const handleToggleStock = (drink, callback = () => {}) => {
    api.updateDrink(token, drink._id, { inStock: !drink.inStock }, (err, result) => {
      if (err) {
        onToast(err instanceof Error ? err.message : 'Stock update failed.', 'error');
        callback(err);
        return;
      }
      onToast(
        `${drink.name} marked ${!drink.inStock ? 'in stock' : 'out of stock'}.`,
        'success'
      );
      onDrinksChanged((refreshError) => {
        if (refreshError) {
          onToast(
            refreshError instanceof Error ? refreshError.message : 'Unable to refresh menu.',
            'error'
          );
        }
        callback(refreshError, result);
      });
    });
  };

  const handleDeleteDrink = (drink, callback = () => {}) => {
    api.deleteDrink(token, drink._id, (err, result) => {
      if (err) {
        onToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
        callback(err);
        return;
      }
      onToast(`Removed ${drink.name} from menu.`, 'success');
      onDrinksChanged((refreshError) => {
        if (refreshError) {
          onToast(
            refreshError instanceof Error ? refreshError.message : 'Unable to refresh menu.',
            'error'
          );
        }
        callback(refreshError, result);
      });
    });
  };

  const filteredOrders =
    queueFilter === 'All' ? orders : orders.filter((o) => o.status === queueFilter);
  const filteredMenuItems = drinks.filter((item) => {
    const matchesCategory = menuCategory === 'All' || item.category === menuCategory;
    const query = menuSearch.trim().toLowerCase();
    const matchesSearch = !query ||
      item.name.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  return (
    <section className="mx-auto max-w-6xl px-6 py-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E2DC] pb-6">
        <div>
          <p className="text-xs text-[#57534E]">
            Manager Workspace · {summary?.activeShift.shiftDate ?? 'Today'} · Barista:{' '}
            {summary?.activeShift.baristaName ?? 'Elena Vance'} · Currency: INR
          </p>
          <h2 className="mt-1 font-display text-3xl font-medium text-[#1C1917]">
            Operations &amp; Ledger
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadDashboard()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-[#E5E2DC] bg-[#FFFFFF] px-3.5 py-2 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#F2F0EC] disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportGzip()}
            disabled={exporting}
            className="inline-flex items-center gap-2 rounded-lg bg-[#6B4226] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#52321C] disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>{exporting ? 'Compressing...' : 'Export Sales (.csv.gz)'}</span>
          </button>
          <button
            type="button"
            onClick={handleShiftToggle}
            disabled={shiftBusy || loading}
            className="rounded-lg border border-[#E5E2DC] bg-white px-3.5 py-2 text-sm font-medium text-[#1C1917] disabled:opacity-60"
          >
            {shiftBusy ? 'Updating shift...' : summary?.activeShift?.shiftId ? 'Close Shift' : 'Start Shift'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] p-5">
          <p className="text-xs text-[#57534E]">Total Completed Sales</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1C1917]">
            {formatINRExact(summary?.totalSales ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">Today: {formatINRExact(summary?.todaySales ?? 0)}</p>
        </div>

        <div className="rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] p-5">
          <p className="text-xs text-[#57534E]">Total Orders</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1C1917]">
            {summary?.totalOrders ?? orders.length}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">
            {summary?.completedOrders ?? 0} completed orders
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] p-5">
          <p className="text-xs text-[#57534E]">Active Queue</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1C1917]">
            {summary?.activeQueue ?? 0}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">
            {summary?.statusCounts.Pending ?? 0} pending · {summary?.statusCounts.Preparing ?? 0}{' '}
            preparing
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] p-5">
          <p className="text-xs text-[#57534E]">Menu Catalog</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1C1917]">
            {drinks.length}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">
            {drinks.filter((d) => d.inStock).length} available now
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="mt-8 flex flex-wrap items-center gap-1 rounded-lg bg-[#F2F0EC] p-1 w-fit">
        {[
          { id: 'overview', label: 'Reports & Ledger' },
          { id: 'queue', label: `Order Queue (${summary?.activeQueue ?? 0})` },
          { id: 'menu', label: `Menu Manager (${drinks.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-md px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-[#FFFFFF] text-[#1C1917] shadow-sm'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: REPORTS & LEDGER */}
      {tab === 'overview' && (
        <div className="mt-6 space-y-8">
          <div className="rounded-xl border border-[#E5E2DC] bg-white p-6">
            <h3 className="text-base font-semibold text-[#1C1917]">Popular Menu Items</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {(summary?.popularItems ?? []).map((item) => (
                <div key={item.name} className="rounded-lg bg-[#FAF9F7] p-3">
                  <p className="truncate text-sm font-medium text-[#1C1917]">{item.name}</p>
                  <p className="mt-1 text-xs text-[#57534E]">{item.quantity} sold</p>
                  <p className="text-xs text-[#57534E]">{formatINR(item.sales)}</p>
                </div>
              ))}
              {(!summary?.popularItems || summary.popularItems.length === 0) && (
                <p className="text-sm text-[#78716C]">Completed orders will populate this list.</p>
              )}
            </div>
          </div>
          {/* Shift summaries */}
          <div className="rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E2DC] px-6 py-4">
              <div>
                <h3 className="text-base font-semibold text-[#1C1917]">
                  Daily Shift Summaries
                </h3>
                <p className="text-xs text-[#57534E]">
                  Aggregated from MongoDB shift records and order transactions (INR)
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSaveShiftLog()}
                disabled={savingLog}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E5E2DC] bg-[#FAF9F7] px-3.5 py-2 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#F2F0EC] disabled:opacity-60 whitespace-nowrap"
              >
                <FileText className="h-4 w-4" />
                <span>{savingLog ? 'Saving...' : 'Save Shift Record'}</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5E2DC] bg-[#FAF9F7] text-xs font-medium text-[#57534E]">
                  <tr>
                    <th className="px-6 py-3">Shift</th>
                    <th className="px-6 py-3">Date</th>
                    <th className="px-6 py-3">Barista</th>
                    <th className="px-6 py-3 text-right">Orders</th>
                    <th className="px-6 py-3 text-right">Cash</th>
                    <th className="px-6 py-3 text-right">Card / UPI</th>
                    <th className="px-6 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E2DC]">
                  {(summary?.shiftSummaries ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-8 text-center text-sm text-[#57534E]">
                        No shift transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    summary?.shiftSummaries.map((row) => (
                      <tr key={row.shift_id} className="hover:bg-[#FAF9F7]">
                        <td className="px-6 py-3 font-mono text-xs tabular-nums text-[#1C1917]">
                          #{row.shift_id}
                        </td>
                        <td className="px-6 py-3 font-mono text-xs tabular-nums text-[#57534E]">
                          {row.shift_date}
                        </td>
                        <td className="px-6 py-3 text-[#1C1917]">{row.barista_name}</td>
                        <td className="px-6 py-3 text-right font-mono tabular-nums text-[#1C1917]">
                          {row.transaction_count}
                        </td>
                        <td className="px-6 py-3 text-right font-mono tabular-nums text-[#57534E]">
                          {formatINRExact(row.cash_revenue)}
                        </td>
                        <td className="px-6 py-3 text-right font-mono tabular-nums text-[#57534E]">
                          {formatINRExact(row.card_revenue)}
                        </td>
                        <td className="px-6 py-3 text-right font-mono font-semibold tabular-nums text-[#1C1917]">
                          {formatINRExact(row.total_revenue)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Saved Shift Log Files */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
              <div className="border-b border-[#E5E2DC] px-6 py-4">
                <h3 className="text-base font-semibold text-[#1C1917]">Saved Shift Reports</h3>
                <p className="text-xs text-[#57534E]">
                  Stored in MongoDB
                </p>
              </div>
              {shiftLogs.length === 0 ? (
                <div className="px-6 py-10 text-center text-sm text-[#57534E]">
                  Save a shift record to keep an operations archive.
                </div>
              ) : (
                <ul className="divide-y divide-[#E5E2DC]">
                  {shiftLogs.map((log) => (
                    <li key={log.filename}>
                      <button
                        type="button"
                        onClick={() => setSelectedLog(log)}
                        className={`flex w-full items-center justify-between gap-3 px-6 py-3.5 text-left text-sm transition-colors hover:bg-[#FAF9F7] ${
                          selectedLog?.filename === log.filename ? 'bg-[#F2F0EC]' : ''
                        }`}
                      >
                        <span className="truncate font-mono text-xs text-[#1C1917]">
                          {log.filename}
                        </span>
                        <span className="shrink-0 font-mono text-xs tabular-nums text-[#78716C]">
                          {log.byteLength} B
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
              <div className="border-b border-[#E5E2DC] px-6 py-4">
                <h3 className="text-base font-semibold text-[#1C1917]">Report Preview</h3>
                <p className="text-xs text-[#57534E]">
                  {selectedLog ? selectedLog.filename : 'Select a saved shift log to inspect'}
                </p>
              </div>
              {selectedLog ? (
                <pre className="max-h-72 overflow-auto bg-[#FAF9F7] p-5 font-mono text-xs leading-relaxed text-[#1C1917]">
                  {selectedLog.content}
                </pre>
              ) : (
                <div className="px-6 py-10 text-center text-sm text-[#57534E]">
                  No report selected.
                </div>
              )}
            </div>
          </div>

          {/* Recent POS Transactions */}
          <div className="rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
            <div className="border-b border-[#E5E2DC] px-6 py-4">
              <h3 className="text-base font-semibold text-[#1C1917]">Recent POS Transactions</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5E2DC] bg-[#FAF9F7] text-xs font-medium text-[#57534E]">
                  <tr>
                    <th className="px-6 py-3">Order Ref</th>
                    <th className="px-6 py-3">Customer</th>
                    <th className="px-6 py-3">Method</th>
                    <th className="px-6 py-3">Recorded</th>
                    <th className="px-6 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E2DC]">
                  {(summary?.recentTransactions ?? []).map((tx) => (
                    <tr key={tx.transaction_id} className="hover:bg-[#FAF9F7]">
                      <td className="px-6 py-3 font-mono text-xs font-medium text-[#1C1917]">
                        {tx.order_ref}
                      </td>
                      <td className="px-6 py-3 text-[#1C1917]">{tx.customer_name}</td>
                      <td className="px-6 py-3 text-[#57534E]">
                        {tx.payment_method === 'Mobile' ? 'UPI / Mobile' : tx.payment_method}
                      </td>
                      <td className="px-6 py-3 font-mono text-xs tabular-nums text-[#78716C]">
                        {new Date(tx.recorded_at).toLocaleTimeString('en-IN', {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="px-6 py-3 text-right font-mono tabular-nums text-[#1C1917]">
                        {formatINRExact(tx.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ORDER QUEUE */}
      {tab === 'queue' && (
        <div className="mt-6">
          <div className="flex flex-wrap items-center gap-2">
            {['All', 'Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled'].map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setQueueFilter(status)}
                className={`rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  queueFilter === status
                    ? 'border-[#6B4226] bg-[#6B4226] text-white'
                    : 'border-[#E5E2DC] bg-[#FFFFFF] text-[#57534E] hover:border-[#78716C]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="mt-6 rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] px-6 py-12 text-center text-sm text-[#57534E]">
              No orders match the selected filter.
            </div>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {filteredOrders.map((order) => {
                const nextStatus = NEXT_STATUS[order.status];
                return (
                  <article
                    key={order._id}
                    className="flex flex-col justify-between rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] p-5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono text-sm font-semibold tabular-nums text-[#1C1917]">
                              {order.orderNumber}
                            </span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[order.status]}`}
                            >
                              {order.status}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#57534E]">
                            {order.customerName} ·{' '}
                            {new Date(order.createdAt).toLocaleTimeString('en-IN', {
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#1C1917]">
                          {formatINR(order.totalPrice)}
                        </span>
                      </div>

                      <ul className="mt-4 space-y-2 border-t border-[#E5E2DC] pt-3 text-sm">
                        {order.items.map((item, idx) => (
                          <li key={`${order._id}-${idx}`}>
                            <span className="font-medium text-[#1C1917]">
                              {item.quantity}x {item.productName ?? item.name}
                            </span>
                            <span className="ml-2 text-xs text-[#57534E]">
                              {Array.isArray(item.customizations)
                                ? item.customizations.join(', ')
                                : [
                                    item.customizations?.milk,
                                    item.customizations?.extraShot ? 'Extra shot' : '',
                                    ...(item.customizations?.syrups ?? []),
                                  ].filter(Boolean).join(', ')}
                            </span>
                          </li>
                        ))}
                      </ul>

                      {order.notes && (
                        <p className="mt-2.5 text-xs text-[#78716C]">Note: {order.notes}</p>
                      )}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E2DC] pt-4">
                      <div className="flex flex-wrap gap-1.5">
                        {['Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed', 'Cancelled'].map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={order.status === st || updatingOrderId === order._id}
                            onClick={() => handleAdvanceStatus(order._id, st)}
                            className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                              order.status === st
                                ? 'border-[#1C1917] bg-[#1C1917] font-medium text-white'
                                : 'border-[#E5E2DC] bg-[#FAF9F7] text-[#57534E] hover:border-[#6B4226] hover:text-[#1C1917]'
                            } disabled:cursor-default`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>

                      {nextStatus && (
                        <button
                          type="button"
                          disabled={updatingOrderId === order._id}
                          onClick={() => handleAdvanceStatus(order._id, nextStatus)}
                          className="rounded-lg bg-[#6B4226] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#52321C] disabled:opacity-60 whitespace-nowrap"
                        >
                          Mark {nextStatus}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MENU MANAGER */}
      {tab === 'menu' && (
        <div className="mt-6 rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E2DC] px-6 py-4">
            <div>
              <h3 className="text-base font-semibold text-[#1C1917]">Catalog Items</h3>
              <p className="text-xs text-[#57534E]">
                Add café products, edit pricing and availability, or remove retired items.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateDrink}
              className="inline-flex items-center gap-2 rounded-lg bg-[#6B4226] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#52321C] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Add Menu Item</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-3 border-b border-[#E5E2DC] px-6 py-4">
            <label className="relative min-w-56 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
              <input
                type="search"
                value={menuSearch}
                onChange={(event) => setMenuSearch(event.target.value)}
                placeholder="Search menu items"
                aria-label="Search menu items"
                className="w-full rounded-lg border border-[#E5E2DC] py-2 pl-9 pr-3 text-sm focus:border-[#6B4226] focus:outline-none"
              />
            </label>
            <select
              aria-label="Filter menu category"
              value={menuCategory}
              onChange={(event) => setMenuCategory(event.target.value)}
              className="rounded-lg border border-[#E5E2DC] bg-white px-3 py-2 text-sm"
            >
              <option value="All">All categories</option>
              {DRINK_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5E2DC] bg-[#FAF9F7] text-xs font-medium text-[#57534E]">
                <tr>
                  <th className="px-6 py-3">Item</th>
                  <th className="px-6 py-3">Category</th>
                  <th className="px-6 py-3 text-right">Price (INR)</th>
                  <th className="px-6 py-3">Availability</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E2DC]">
                {filteredMenuItems.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-sm text-[#57534E]">
                      No menu items match these filters.
                    </td>
                  </tr>
                )}
                {filteredMenuItems.map((drink) => (
                  <tr key={drink._id} className="hover:bg-[#FAF9F7]">
                    <td className="px-6 py-3.5">
                      <p className="font-medium text-[#1C1917]">{drink.name}</p>
                      <p className="max-w-xs truncate text-xs text-[#78716C]">
                        {drink.description}
                      </p>
                    </td>
                    <td className="px-6 py-3.5 text-[#57534E]">{drink.category}</td>
                    <td className="px-6 py-3.5 text-right font-mono tabular-nums text-[#1C1917]">
                      {formatINR(drink.price)}
                    </td>
                    <td className="px-6 py-3.5">
                      <button
                        type="button"
                        onClick={() => handleToggleStock(drink)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                          drink.inStock
                            ? 'bg-[#DCFCE7] text-[#166534] hover:bg-[#BBF7D0]'
                            : 'bg-[#F4F4F5] text-[#52525B] hover:bg-[#E4E4E7]'
                        }`}
                      >
                        {drink.inStock ? 'In Stock' : 'Sold Out'}
                      </button>
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditDrink(drink)}
                          aria-label={`Edit ${drink.name}`}
                          className="rounded-lg p-1.5 text-[#57534E] transition-colors hover:bg-[#F2F0EC] hover:text-[#1C1917]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDrink(drink)}
                          aria-label={`Delete ${drink.name}`}
                          className="rounded-lg p-1.5 text-[#57534E] transition-colors hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Drink Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drink-editor-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditorOpen(false);
          }}
        >
          <div className="animate-fade-up max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] p-6 shadow-xl">
            <div className="flex items-center justify-between gap-4 border-b border-[#E5E2DC] pb-4">
              <h3 id="drink-editor-title" className="font-display text-2xl font-medium text-[#1C1917]">
                {form.id ? 'Edit Menu Item' : 'Add Menu Item'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Close editor"
                className="rounded-lg p-1.5 text-[#57534E] hover:bg-[#F2F0EC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitDrink} className="mt-5 space-y-4">
              <div>
                <label htmlFor="drink-name" className="block text-sm font-medium text-[#1C1917]">
                  Name
                </label>
                <input
                  id="drink-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E5E2DC] px-3 py-2 text-sm focus:border-[#6B4226] focus:outline-none focus:ring-2 focus:ring-[#6B4226]/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="drink-cat" className="block text-sm font-medium text-[#1C1917]">
                    Category
                  </label>
                  <select
                    id="drink-cat"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-2 text-sm focus:border-[#6B4226] focus:outline-none"
                  >
                    {DRINK_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="drink-price" className="block text-sm font-medium text-[#1C1917]">
                    Price (₹ INR)
                  </label>
                  <input
                    id="drink-price"
                    type="number"
                    step="1"
                    min="1"
                    max="100000"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#E5E2DC] px-3 py-2 font-mono text-sm tabular-nums focus:border-[#6B4226] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="drink-desc" className="block text-sm font-medium text-[#1C1917]">
                  Description
                </label>
                <textarea
                  id="drink-desc"
                  rows={2}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E5E2DC] px-3 py-2 text-sm focus:border-[#6B4226] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="drink-image" className="block text-sm font-medium text-[#1C1917]">
                  Product image URL (optional)
                </label>
                <input
                  id="drink-image"
                  type="text"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="https://example.com/product.jpg"
                  className="mt-1 w-full rounded-lg border border-[#E5E2DC] px-3 py-2 text-sm focus:border-[#6B4226] focus:outline-none"
                />
              </div>

              {['Coffee & Beverages', 'Tea & Hot Drinks', 'Milkshakes & Juices'].includes(form.category) && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="drink-notes" className="block text-sm font-medium text-[#1C1917]">
                      Tasting notes
                    </label>
                    <input
                      id="drink-notes"
                      type="text"
                      value={form.tastingNotes}
                      onChange={(e) => setForm({ ...form, tastingNotes: e.target.value })}
                      placeholder="Cocoa, hazelnut, honey"
                      className="mt-1 w-full rounded-lg border border-[#E5E2DC] px-3 py-2 text-sm focus:border-[#6B4226] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="drink-size" className="block text-sm font-medium text-[#1C1917]">
                      Size (oz)
                    </label>
                    <input
                      id="drink-size"
                      type="number"
                      min="1"
                      max="64"
                      value={form.sizeOz}
                      onChange={(e) => setForm({ ...form, sizeOz: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-[#E5E2DC] px-3 py-2 font-mono text-sm tabular-nums focus:border-[#6B4226] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="drink-tags" className="block text-sm font-medium text-[#1C1917]">
                  Tags (comma-separated)
                </label>
                <input
                  id="drink-tags"
                  type="text"
                  value={form.tags}
                  onChange={(e) => setForm({ ...form, tags: e.target.value })}
                  placeholder="Single Origin, Dairy-Free"
                  className="mt-1 w-full rounded-lg border border-[#E5E2DC] px-3 py-2 text-sm focus:border-[#6B4226] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-6 pt-1">
                {['Coffee & Beverages', 'Tea & Hot Drinks', 'Milkshakes & Juices'].includes(form.category) && (
                  <label className="inline-flex items-center gap-2 text-sm text-[#1C1917]">
                    <input
                      type="checkbox"
                      checked={form.isIced}
                      onChange={(e) => setForm({ ...form, isIced: e.target.checked })}
                      className="h-4 w-4 rounded border-[#E5E2DC] accent-[#6B4226]"
                    />
                    Served iced
                  </label>
                )}
                <label className="inline-flex items-center gap-2 text-sm text-[#1C1917]">
                  <input
                    type="checkbox"
                    checked={form.inStock}
                    onChange={(e) => setForm({ ...form, inStock: e.target.checked })}
                    className="h-4 w-4 rounded border-[#E5E2DC] accent-[#6B4226]"
                  />
                  In stock
                </label>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-[#E5E2DC] pt-4">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="rounded-lg border border-[#E5E2DC] px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#F2F0EC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDrink}
                  className="rounded-lg bg-[#6B4226] px-4 py-2 text-sm font-medium text-white hover:bg-[#52321C] disabled:opacity-60"
                >
                  {savingDrink ? 'Saving...' : form.id ? 'Save Changes' : 'Create Drink'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
