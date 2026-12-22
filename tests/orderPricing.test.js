const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateOrderPricing, OrderPricingError } = require('../utils/orderPricing');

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

test('prices from the MongoDB menu item and ignores client-supplied prices', function testCatalogPricing() {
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

test('rejects unavailable products and invalid customization choices', function testInvalidProducts() {
  assert.throws(
    function calculateUnavailableProduct() {
      calculateOrderPricing(
      [{ menuItemId: 'menu-1', quantity: 1 }],
      [{ ...menuItem, isAvailable: false }]
      );
    },
    OrderPricingError
  );
  assert.throws(
    function calculateInvalidCustomization() {
      calculateOrderPricing(
      [{ menuItemId: 'menu-1', quantity: 1, customizations: { milk: 'Gold Milk' } }],
      [menuItem]
      );
    },
    /Invalid milk selection/
  );
});

test('rejects quantities outside the accepted range', function testQuantityRange() {
  assert.throws(
    function calculateInvalidQuantity() {
      calculateOrderPricing([{ menuItemId: 'menu-1', quantity: 0 }], [menuItem]);
    },
    /quantity must be between 1 and 20/
  );
});
