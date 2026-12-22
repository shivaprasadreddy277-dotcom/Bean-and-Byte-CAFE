import { RefreshCw } from 'lucide-react';
import { formatINR } from '../constants.js';

const STEPS = ['Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed'];

const STATUS_STYLE = {
  Pending: 'bg-[#FEF3C7] text-[#92400E]',
  Confirmed: 'bg-[#DBEAFE] text-[#1E40AF]',
  Preparing: 'bg-[#DBEAFE] text-[#1E40AF]',
  Ready: 'bg-[#DCFCE7] text-[#166534]',
  Completed: 'bg-[#F4F4F5] text-[#3F3F46]',
  Cancelled: 'bg-[#FEE2E2] text-[#991B1B]',
};

export function OrderTracker({
  user,
  orders,
  loading,
  onRefresh,
  onOpenAuth,
  onBrowseMenu,
}) {
  if (!user) {
    return (
      <section className="mx-auto max-w-4xl px-6 py-20 text-center">
        <h2 className="font-display text-3xl font-medium text-[#1C1917]">Track your order</h2>
        <p className="mx-auto mt-3 max-w-md text-base text-[#57534E]">
          Sign in to follow your café order through preparation and pickup.
        </p>
        <div className="mt-7 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenAuth}
            className="rounded-lg bg-[#6B4226] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#52321C]"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={onBrowseMenu}
            className="rounded-lg border border-[#E5E2DC] px-5 py-2.5 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#F2F0EC]"
          >
            View Menu
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-6 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E2DC] pb-6">
        <div>
          <p className="text-xs text-[#57534E]">Signed in as {user.name}</p>
          <h2 className="mt-1 font-display text-3xl font-medium text-[#1C1917]">Your Orders</h2>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-[#E5E2DC] bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#F2F0EC] disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Status</span>
        </button>
      </div>

      {loading && orders.length === 0 ? (
        <div className="mt-8 space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-40 animate-pulse rounded-xl border border-[#E5E2DC] bg-[#F2F0EC]" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-12 rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] px-6 py-14 text-center">
          <p className="font-display text-xl text-[#1C1917]">No orders yet</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-[#57534E]">
            Once you place an order from the menu, live status updates appear here automatically.
          </p>
          <button
            type="button"
            onClick={onBrowseMenu}
            className="mt-5 rounded-lg bg-[#6B4226] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#52321C]"
          >
            Explore Menu
          </button>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {orders.map((order) => {
            const currentIdx = STEPS.indexOf(order.status);
            const formattedDate = new Date(order.createdAt).toLocaleString('en-IN', {
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            });

            return (
              <article
                key={order._id}
                className="rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] p-6 transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="font-mono font-semibold tabular-nums text-[#1C1917]">
                      {order.orderNumber}
                    </span>
                    <span aria-hidden="true" className="text-[#D6D3CD]">
                      ·
                    </span>
                    <span className="text-[#57534E]">{formattedDate}</span>
                    <span aria-hidden="true" className="text-[#D6D3CD]">
                      ·
                    </span>
                    <span className="font-mono font-medium tabular-nums text-[#1C1917]">
                      {formatINR(order.totalPrice)}
                    </span>
                  </div>

                  <span
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[order.status]}`}
                  >
                    {order.status}
                  </span>
                </div>

                {/* Accessible Status Stepper */}
                {order.status === 'Cancelled' ? (
                  <p className="mt-5 rounded-lg bg-[#FEF2F2] px-3 py-2 text-sm text-[#991B1B]">
                    This order was cancelled.
                  </p>
                ) : (
                <div className="mt-6 grid grid-cols-5 gap-3" aria-label={`Order status: ${order.status}`}>
                  {STEPS.map((step, idx) => {
                    const reached = idx <= currentIdx;
                    return (
                      <div key={step}>
                        <div
                          className={`h-1.5 w-full rounded-sm transition-colors ${
                            reached ? 'bg-[#6B4226]' : 'bg-[#E5E2DC]'
                          }`}
                        />
                        <p
                          className={`mt-2 text-xs ${
                            idx === currentIdx
                              ? 'font-semibold text-[#1C1917]'
                              : reached
                                ? 'text-[#57534E]'
                                : 'text-[#A8A29E]'
                          }`}
                        >
                          {step}
                        </p>
                      </div>
                    );
                  })}
                </div>
                )}

                <p className="mt-4 text-xs text-[#57534E]">
                  Payment: {order.paymentMethod} · {order.paymentStatus}
                </p>

                {/* Itemized café products */}
                <ul className="mt-5 divide-y divide-[#E5E2DC] border-t border-[#E5E2DC] pt-3">
                  {order.items.map((item, idx) => {
                    const mods = Array.isArray(item.customizations)
                      ? item.customizations.join(' · ')
                      : [
                          item.customizations?.milk,
                          ...(item.customizations?.extraShot ? ['Extra shot'] : []),
                          ...(item.customizations?.syrups ?? []),
                        ].filter(Boolean).join(' · ');
                    return (
                      <li key={`${item.menuItem ?? item.drink}-${idx}`} className="flex items-start justify-between gap-4 py-2.5 text-sm">
                        <div>
                          <span className="font-medium text-[#1C1917]">
                            {item.quantity}x {item.productName ?? item.name}
                          </span>
                          <p className="mt-0.5 text-xs text-[#57534E]">{mods}</p>
                        </div>
                        <span className="font-mono text-sm tabular-nums text-[#57534E]">
                          {formatINR(item.unitPrice * item.quantity)}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                {order.notes && (
                  <p className="mt-3 border-t border-[#E5E2DC] pt-3 text-xs text-[#57534E]">
                    Note: {order.notes}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
