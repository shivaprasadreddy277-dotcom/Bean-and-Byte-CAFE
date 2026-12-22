import { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import {
  calculateUnitPrice,
  EXTRA_SHOT_PRICE,
  formatINR,
  MILK_OPTIONS,
  SYRUP_OPTIONS,
  SYRUP_PRICE,
} from '../constants.js';
import { DrinkArtwork } from './DrinkArtwork.jsx';

export function CustomizeModal({ drink, onClose, onAddToCart }) {
  const [milk, setMilk] = useState('Whole Milk');
  const [extraShot, setExtraShot] = useState(false);
  const [syrups, setSyrups] = useState([]);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (drink) {
      setMilk(drink.category === 'Pour-Over' || drink.category === 'Cold Coffee' ? 'No Milk' : 'Whole Milk');
      setExtraShot(false);
      setSyrups([]);
      setQuantity(1);
    }
  }, [drink]);

  if (!drink) return null;

  const customizations = { milk, extraShot, syrups };
  const unitPrice = calculateUnitPrice(drink.price, customizations);
  const lineTotal = unitPrice * quantity;

  const toggleSyrup = (flavor) => {
    setSyrups((prev) =>
      prev.includes(flavor) ? prev.filter((item) => item !== flavor) : [...prev, flavor]
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customize-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-fade-up flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] shadow-xl sm:flex-row">
        <div className="sm:w-5/12 sm:shrink-0">
          <DrinkArtwork drink={drink} className="h-48 sm:h-full sm:aspect-auto" />
        </div>

        <div className="flex flex-1 flex-col overflow-y-auto p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-[#57534E]">
                {drink.category} · {drink.isIced ? 'Iced' : 'Hot'}
                {drink.sizeOz ? ` · ${drink.sizeOz} oz` : ''}
              </p>
              <h2 id="customize-title" className="mt-1 font-display text-2xl font-medium text-[#1C1917]">
                {drink.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close customization dialog"
              className="rounded-lg p-1.5 text-[#57534E] transition-colors hover:bg-[#F2F0EC] hover:text-[#1C1917]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <p className="mt-2 text-sm leading-relaxed text-[#57534E]">{drink.description}</p>
          {drink.tastingNotes && (
            <p className="mt-2 text-xs text-[#78716C]">Notes: {drink.tastingNotes}</p>
          )}

          <div className="mt-5 space-y-5 border-t border-[#E5E2DC] pt-5">
            {/* Milk choice */}
            <div>
              <p className="text-sm font-medium text-[#1C1917]">Milk choice</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {MILK_OPTIONS.map((opt) => {
                  const active = milk === opt.label;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setMilk(opt.label)}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs transition-colors ${
                        active
                          ? 'border-[#6B4226] bg-[#6B4226]/5 font-medium text-[#1C1917]'
                          : 'border-[#E5E2DC] bg-[#FFFFFF] text-[#57534E] hover:border-[#78716C]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {opt.upcharge > 0 && (
                        <span className="font-mono tabular-nums text-[#78716C]">
                          +{formatINR(opt.upcharge)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Extra shot */}
            <div className="flex items-center justify-between rounded-lg border border-[#E5E2DC] px-3.5 py-3">
              <div>
                <p className="text-sm font-medium text-[#1C1917]">Add extra espresso shot</p>
                <p className="text-xs text-[#57534E]">Pulled ristretto from our house blend</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={extraShot}
                onClick={() => setExtraShot((v) => !v)}
                className={`rounded-lg border px-3 py-1.5 font-mono text-xs tabular-nums transition-colors ${
                  extraShot
                    ? 'border-[#6B4226] bg-[#6B4226] text-white'
                    : 'border-[#E5E2DC] bg-[#FAF9F7] text-[#1C1917] hover:border-[#6B4226]'
                }`}
              >
                {extraShot ? 'Added' : `+${formatINR(EXTRA_SHOT_PRICE)}`}
              </button>
            </div>

            {/* House syrups */}
            <div>
              <p className="text-sm font-medium text-[#1C1917]">
                House syrups{' '}
                <span className="font-normal text-[#78716C]">
                  (+<span className="font-mono tabular-nums">{formatINR(SYRUP_PRICE)}</span> each)
                </span>
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {SYRUP_OPTIONS.map((flavor) => {
                  const selected = syrups.includes(flavor);
                  return (
                    <button
                      key={flavor}
                      type="button"
                      onClick={() => toggleSyrup(flavor)}
                      className={`rounded-lg border px-3 py-1.5 text-xs transition-colors whitespace-nowrap ${
                        selected
                          ? 'border-[#6B4226] bg-[#6B4226] font-medium text-white'
                          : 'border-[#E5E2DC] bg-[#FFFFFF] text-[#57534E] hover:border-[#78716C]'
                      }`}
                    >
                      {flavor}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between gap-4 border-t border-[#E5E2DC] pt-5">
            <div className="flex items-center rounded-lg border border-[#E5E2DC]">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="p-2.5 text-[#57534E] hover:text-[#1C1917]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center font-mono text-sm font-medium tabular-nums text-[#1C1917]">
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                className="p-2.5 text-[#57534E] hover:text-[#1C1917]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onAddToCart(drink, quantity, customizations);
                onClose();
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#6B4226] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#52321C] whitespace-nowrap"
            >
              <span>Add to Bag</span>
              <span className="font-mono tabular-nums">{formatINR(lineTotal)}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
