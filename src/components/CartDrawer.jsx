import { useState } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { formatINR } from '../constants.js';

export function CartDrawer({
  isOpen,
  items,
  user,
  submitting,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onCheckout,
  onOpenAuth,
}) {
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Card');

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const handlePlaceOrder = () => {
    if (!user) {
      onOpenAuth();
      return;
    }
    onCheckout(notes, paymentMethod, (error, result) => {
      setNotes('');
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-slide-in-right flex h-full w-full max-w-md flex-col border-l border-[#E5E2DC] bg-[#FFFFFF] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E5E2DC] px-6 py-5">
          <div>
            <h2 className="font-display text-xl font-medium text-[#1C1917]">Your Bag</h2>
            <p className="text-xs text-[#57534E]">
              <span className="font-mono tabular-nums">{itemCount}</span>{' '}
              {itemCount === 1 ? 'item' : 'items'} selected for pickup
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="rounded-lg p-1.5 text-[#57534E] transition-colors hover:bg-[#F2F0EC] hover:text-[#1C1917]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="font-display text-lg text-[#1C1917]">Your bag is empty</p>
              <p className="mt-1.5 max-w-xs text-sm text-[#57534E]">
                Explore the café menu and add your favorites to the bag.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 rounded-lg border border-[#E5E2DC] px-4 py-2 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#F2F0EC]"
              >
                Browse Menu
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E5E2DC]">
              {items.map((item) => {
                const detailParts = [
                  item.customizations.milk,
                  ...(item.customizations.extraShot ? ['Extra shot'] : []),
                  ...item.customizations.syrups,
                ];
                return (
                  <li key={item.key} className="py-4 first:pt-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[#1C1917]">{item.drink.name}</h3>
                        <p className="mt-0.5 text-xs text-[#57534E]">
                          {detailParts.join(' · ')}
                        </p>
                      </div>
                      <span className="font-mono text-sm font-medium tabular-nums text-[#1C1917]">
                        {formatINR(item.unitPrice * item.quantity)}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-lg border border-[#E5E2DC]">
                        <button
                          type="button"
                          aria-label={`Decrease quantity for ${item.drink.name}`}
                          onClick={() => onUpdateQuantity(item.key, -1)}
                          className="p-1.5 text-[#57534E] hover:text-[#1C1917]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center font-mono text-xs tabular-nums text-[#1C1917]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase quantity for ${item.drink.name}`}
                          onClick={() => onUpdateQuantity(item.key, 1)}
                          className="p-1.5 text-[#57534E] hover:text-[#1C1917]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.key)}
                        aria-label={`Remove ${item.drink.name}`}
                        className="inline-flex items-center gap-1 text-xs text-[#78716C] transition-colors hover:text-[#991B1B]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="space-y-4 border-t border-[#E5E2DC] bg-[#FAF9F7] px-6 py-5">
            <div>
              <p className="text-xs font-medium text-[#57534E]">Payment method (demo only)</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {['Card', 'Cash', 'UPI'].map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`rounded-lg border py-2 text-xs font-medium transition-colors ${
                      paymentMethod === method
                        ? 'border-[#6B4226] bg-[#FFFFFF] text-[#1C1917]'
                        : 'border-[#E5E2DC] bg-transparent text-[#57534E] hover:border-[#78716C]'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-[#78716C]">
                This records your selection only. No real payment is processed.
              </p>
            </div>

            <div>
              <label htmlFor="order-notes" className="block text-xs font-medium text-[#57534E]">
                Barista note (optional)
              </label>
              <input
                id="order-notes"
                type="text"
                maxLength={200}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Extra hot, light ice, sleeve..."
                className="mt-1.5 w-full rounded-lg border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#6B4226] focus:outline-none focus:ring-2 focus:ring-[#6B4226]/20"
              />
            </div>

            <div className="flex items-baseline justify-between border-t border-[#E5E2DC] pt-3">
              <span className="text-sm font-medium text-[#57534E]">Order total</span>
              <span className="font-mono text-lg font-semibold tabular-nums text-[#1C1917]">
                {formatINR(subtotal)}
              </span>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handlePlaceOrder}
              className="w-full rounded-lg bg-[#6B4226] px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-[#52321C] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? 'Placing order...'
                : user
                  ? `Place Order · ${formatINR(subtotal)}`
                  : 'Sign In to Checkout'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
