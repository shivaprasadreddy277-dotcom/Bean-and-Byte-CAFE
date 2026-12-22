export class OrderPricingError extends Error {}

function getCustomization(item, label) {
  return item.customizations.find(
    (customization) => customization.name.toLowerCase() === label.toLowerCase()
  );
}

function optionPrice(configuration, option) {
  const prices = configuration.optionPrices;
  if (prices && typeof prices.get === 'function') {
    return prices.get(option) ?? configuration.price ?? 0;
  }
  return prices?.[option] ?? configuration.price ?? 0;
}

function addSelection(item, requested, label, snapshots) {
  const configuration = getCustomization(item, label);
  if (!configuration) throw new OrderPricingError(`${label} is not available for ${item.name}.`);
  const selected = String(requested).trim();
  const option = configuration.options.find(
    (available) => available.toLowerCase() === selected.toLowerCase()
  );
  if (!option) {
    throw new OrderPricingError(`Invalid ${label.toLowerCase()} selection for ${item.name}.`);
  }
  snapshots.push(`${label}: ${option}`);
  return optionPrice(configuration, option);
}

function priceItem(item, requestItem) {
  const selections = requestItem.customizations && typeof requestItem.customizations === 'object'
    ? requestItem.customizations
    : {};
  const snapshots = [];
  let addedPrice = 0;
  const handled = new Set();
  const milk = selections.milk;
  if (milk) {
    if (typeof milk !== 'string') throw new OrderPricingError('Milk selection must be a string.');
    if (getCustomization(item, 'Milk')) {
      addedPrice += addSelection(item, milk, 'Milk', snapshots);
    } else if (!['Whole Milk', 'No Milk'].includes(milk)) {
      throw new OrderPricingError(`Milk customization is not available for ${item.name}.`);
    }
    handled.add('milk');
  }

  if (selections.extraShot !== undefined && typeof selections.extraShot !== 'boolean') {
    throw new OrderPricingError('Extra shot selection must be true or false.');
  }
  if (selections.extraShot) {
    addedPrice += addSelection(item, 'Add', 'Extra shot', snapshots);
    handled.add('extraShot');
  }

  if (selections.syrups !== undefined && !Array.isArray(selections.syrups)) {
    throw new OrderPricingError('Syrup selections must be an array.');
  }
  if (Array.isArray(selections.syrups) && selections.syrups.length) {
    const configuration = getCustomization(item, 'Syrup');
    if (!configuration) throw new OrderPricingError(`Syrup is not available for ${item.name}.`);
    const syrups = [...new Set(selections.syrups.map((value) => String(value).trim()))];
    if (syrups.length > 4) throw new OrderPricingError('Choose no more than four syrups.');
    for (const syrup of syrups) {
      addedPrice += addSelection(item, syrup, 'Syrup', snapshots);
    }
    handled.add('syrups');
  }

  for (const [label, value] of Object.entries(selections)) {
    if (handled.has(label) || ['milk', 'extraShot', 'syrups'].includes(label)) continue;
    if (value === undefined || value === null || value === '' || value === false) continue;
    if (Array.isArray(value)) throw new OrderPricingError('Invalid customization selection.');
    addedPrice += addSelection(item, value, label, snapshots);
  }

  return {
    menuItem: item._id,
    productName: item.name,
    unitPrice: Number((item.price + addedPrice).toFixed(2)),
    quantity: requestItem.quantity,
    customizations: snapshots,
  };
}

export function calculateOrderPricing(requestedItems, menuItems) {
  const menuById = new Map(menuItems.map((item) => [String(item._id), item]));
  let subtotal = 0;
  const items = requestedItems.map((requestItem) => {
    const id = String(requestItem.menuItemId || requestItem.drinkId || '');
    const item = menuById.get(id);
    if (!item || !item.isAvailable) {
      throw new OrderPricingError('A selected menu item is unavailable.');
    }
    const quantity = Number(requestItem.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      throw new OrderPricingError('Each item quantity must be between 1 and 20.');
    }
    const line = priceItem(item, requestItem);
    line.quantity = quantity;
    subtotal += line.unitPrice * quantity;
    return line;
  });
  return { items, subtotal: Number(subtotal.toFixed(2)) };
}
