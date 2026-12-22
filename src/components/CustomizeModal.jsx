import { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { calculateUnitPrice, formatINR } from '../constants.js';
import { DrinkArtwork } from './DrinkArtwork.jsx';

export function CustomizeModal({ drink, onClose, onAddToCart }) {
  const [milk, setMilk] = useState('Whole Milk');
  const [extraShot, setExtraShot] = useState(false);
  const [syrups, setSyrups] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const definitions = drink?.customizations ?? [];
  const milkDefinition = definitions.find((option) => option.name === 'Milk');
  const shotDefinition = definitions.find((option) => option.name === 'Extra shot');
  const syrupDefinition = definitions.find((option) => option.name === 'Syrup');

  useEffect(() => {
    if (!drink) return;
    setMilk(milkDefinition?.options?.[0] ?? 'Whole Milk');
    setExtraShot(false);
    setSyrups([]);
    setQuantity(1);
  }, [drink, milkDefinition]);

  if (!drink) return null;

  const customizations = { milk, extraShot, syrups };
  const unitPrice = calculateUnitPrice(drink.price, customizations, definitions);
  const lineTotal = unitPrice * quantity;

  const toggleSyrup = (flavor) => {
    setSyrups((current) =>
      current.includes(flavor)
        ? current.filter((item) => item !== flavor)
        : current.length < 4 ? [...current, flavor] : current
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customize-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="animate-fade-up flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#E5E2DC] bg-white shadow-xl sm:flex-row">
        <div className="sm:w-5/12 sm:shrink-0">
          <DrinkArtwork drink={drink} className="h-48 sm:h-full sm:aspect-auto" />
        </div>
        <div className="flex flex-1 flex-col overflow-y-auto p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-[#57534E]">{drink.category}</p>
              <h2 id="customize-title" className="mt-1 font-display text-2xl font-medium text-[#1C1917]">
                {drink.name}
              </h2>
            </div>
            <button type="button" onClick={onClose} aria-label="Close customization dialog">
              <X className="h-5 w-5" />
            </button>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[#57534E]">{drink.description}</p>

          <div className="mt-5 space-y-5 border-t border-[#E5E2DC] pt-5">
            {milkDefinition && (
              <div>
                <p className="text-sm font-medium text-[#1C1917]">Milk choice</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {milkDefinition.options.map((option) => {
                    const price = milkDefinition.optionPrices?.[option] ?? milkDefinition.price ?? 0;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setMilk(option)}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                          milk === option
                            ? 'border-[#6B4226] bg-[#6B4226]/5 font-medium text-[#1C1917]'
                            : 'border-[#E5E2DC] text-[#57534E]'
                        }`}
                      >
                        <span>{option}</span>
                        {price > 0 && <span>+{formatINR(price)}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {shotDefinition && (
              <div className="flex items-center justify-between rounded-lg border border-[#E5E2DC] px-3.5 py-3">
                <div>
                  <p className="text-sm font-medium text-[#1C1917]">Add extra shot</p>
                  <p className="text-xs text-[#57534E]">+{formatINR(shotDefinition.price)}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={extraShot}
                  onClick={() => setExtraShot((value) => !value)}
                  className="rounded-lg border border-[#6B4226] px-3 py-1.5 text-xs"
                >
                  {extraShot ? 'Added' : 'Add'}
                </button>
              </div>
            )}

            {syrupDefinition && (
              <div>
                <p className="text-sm font-medium text-[#1C1917]">
                  House syrups <span className="font-normal">(+{formatINR(syrupDefinition.price)} each)</span>
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {syrupDefinition.options.map((flavor) => {
                    const selected = syrups.includes(flavor);
                    return (
                      <button
                        key={flavor}
                        type="button"
                        onClick={() => toggleSyrup(flavor)}
                        className={`rounded-lg border px-3 py-1.5 text-xs ${
                          selected ? 'border-[#6B4226] bg-[#6B4226] text-white' : 'border-[#E5E2DC] text-[#57534E]'
                        }`}
                      >
                        {flavor}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex items-center justify-between gap-4 border-t border-[#E5E2DC] pt-5">
            <div className="flex items-center rounded-lg border border-[#E5E2DC]">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                className="p-2.5"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center font-mono text-sm">{quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((value) => Math.min(20, value + 1))}
                className="p-2.5"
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
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#6B4226] px-4 py-2.5 text-sm font-medium text-white"
            >
              <span>Add to Bag</span>
              <span className="font-mono">{formatINR(lineTotal)}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
