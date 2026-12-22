export const DRINK_CATEGORIES = [
  'Espresso',
  'Cold Coffee',
  'Pour-Over',
  'Tea & Matcha',
  'Seasonal',
];

// Indian Rupee (INR) customization pricing
export const MILK_OPTIONS = [
  { label: 'Whole Milk', upcharge: 0 },
  { label: 'Skim Milk', upcharge: 0 },
  { label: 'No Milk', upcharge: 0 },
  { label: 'Oat Milk', upcharge: 60 },
  { label: 'Almond Milk', upcharge: 60 },
  { label: 'Coconut Milk', upcharge: 60 },
];

export const SYRUP_OPTIONS = ['Vanilla', 'Cardamom', 'Honey', 'Brown Sugar'];
export const EXTRA_SHOT_PRICE = 80;
export const SYRUP_PRICE = 45;

export function calculateUnitPrice(basePrice, customizations) {
  const milkOption = MILK_OPTIONS.find((m) => m.label === customizations.milk);
  const milkFee = milkOption ? milkOption.upcharge : 0;
  const shotFee = customizations.extraShot ? EXTRA_SHOT_PRICE : 0;
  const syrupFee = (customizations.syrups?.length ?? 0) * SYRUP_PRICE;
  return Number((Number(basePrice) + milkFee + shotFee + syrupFee).toFixed(2));
}

export function formatINR(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatINRExact(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}
