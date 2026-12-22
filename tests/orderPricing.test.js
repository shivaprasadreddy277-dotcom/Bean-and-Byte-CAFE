import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateOrderPricing, OrderPricingError } from '../utils/orderPricing.js';

const menuItem = {
  _id: 'menu-1',
  name: 'Test Latte',
  price: 120,
  isAvailable: true,
  customizations: [
    {
      name: 'Milk',
      options: ['Whole Milk', 'Oat Milk'],
      optionPrices: new Map([['Whole Milk', 0], ['Oat Milk', 25]]),
    },
    { name: 'Extra shot', options: ['Add'], price: 40 },
    { name: 'Syrup', options: ['Vanilla'], price: 15 },
  ],
};

test('prices from the MongoDB menu item and ignores client-supplied prices', () => {
  const result = calculateOrderPricing(
    [{
      menuItemId: 'menu-1',
      quantity: 2,
      price: 0.01,
      unitPrice: 0.01,
      customizations: {
        milk: 'Oat Milk',
        extraShot: true,
        syrups: ['Vanilla'],
      },
    }],
    [menuItem]
  );

  assert.equal(result.items[0].unitPrice, 200);
  assert.equal(result.subtotal, 400);
  assert.deepEqual(result.items[0].customizations, [
    'Milk: Oat Milk',
    'Extra shot: Add',
    'Syrup: Vanilla',
  ]);
});

test('rejects unavailable products and invalid customization choices', () => {
  assert.throws(
    () => calculateOrderPricing(
      [{ menuItemId: 'menu-1', quantity: 1 }],
      [{ ...menuItem, isAvailable: false }]
    ),
    OrderPricingError
  );
  assert.throws(
    () => calculateOrderPricing(
      [{ menuItemId: 'menu-1', quantity: 1, customizations: { milk: 'Gold Milk' } }],
      [menuItem]
    ),
    /Invalid milk selection/
  );
});

test('rejects quantities outside the accepted range', () => {
  assert.throws(
    () => calculateOrderPricing([{ menuItemId: 'menu-1', quantity: 0 }], [menuItem]),
    /quantity must be between 1 and 20/
  );
});
