const beverageCustomizations = [
  {
    name: 'Milk',
    options: ['Whole Milk', 'Skim Milk', 'No Milk', 'Oat Milk', 'Almond Milk', 'Coconut Milk'],
    optionPrices: {
      'Whole Milk': 0,
      'Skim Milk': 0,
      'No Milk': 0,
      'Oat Milk': 60,
      'Almond Milk': 60,
      'Coconut Milk': 60,
    },
  },
  { name: 'Extra shot', options: ['Add'], price: 80 },
  { name: 'Syrup', options: ['Vanilla', 'Cardamom', 'Honey', 'Brown Sugar'], price: 45 },
];

function menuItem(name, description, category, price, image, tags = [], customizations) {
  return {
    name,
    description,
    category,
    price,
    image,
    tags,
    isAvailable: true,
    customizations: customizations ?? (category === 'Coffee & Beverages' ? beverageCustomizations : []),
  };
}

const INITIAL_MENU_ITEMS = [
  menuItem('Velvet Cortado', 'A balanced double espresso finished with silky steamed milk.', 'Coffee & Beverages', 220, '/src/assets/images/drink_cortado_1797751229130.jpg', ['Signature'], [{ name: 'Milk', options: ['Whole', 'Oat', 'Almond'], price: 40 }]),
  menuItem('Cardamom Flat White', 'Double espresso with velvety milk and fragrant green cardamom.', 'Coffee & Beverages', 260, '/src/assets/images/drink_flat_white_1797751230324.jpg', ['Bestseller']),
  menuItem('Nitro Barrel Cold Brew', 'Eighteen-hour steeped coffee served chilled and smooth.', 'Coffee & Beverages', 290, '/src/assets/images/drink_cold_brew_1797751230071.jpg', ['Cold brew']),
  menuItem('Citrus Espresso Tonic', 'Bright espresso, botanical tonic and a twist of fresh orange.', 'Coffee & Beverages', 310, '/src/assets/images/drink_espresso_tonic_1797751228776.jpg', ['Seasonal']),
  menuItem('Ceremonial Matcha Oat', 'Uji matcha whisked to order and served over chilled oat milk.', 'Tea & Hot Drinks', 340, '/src/assets/images/drink_iced_matcha_1797751229513.jpg', ['Dairy-free']),
  menuItem('Masala Chai', 'Slow-simmered Assam tea with ginger, cardamom and warming spices.', 'Tea & Hot Drinks', 150, 'https://images.unsplash.com/photo-1571934811356-5cc061b6821f?w=900'),
  menuItem('Honey Hojicha Latte', 'Roasted Japanese green tea with steamed milk and wildflower honey.', 'Tea & Hot Drinks', 280, 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=900'),
  menuItem('Dark Hot Chocolate', 'Rich couverture chocolate folded into steamed milk.', 'Tea & Hot Drinks', 240, 'https://images.unsplash.com/photo-1542990253-0b8be3e4c4a4?w=900'),
  menuItem('Mango Lassi', 'Fresh mango blended with creamy yogurt and a hint of cardamom.', 'Milkshakes & Juices', 220, 'https://images.unsplash.com/photo-1525385133512-2f3bdd039054?w=900'),
  menuItem('Strawberry Milkshake', 'Real strawberries blended with vanilla bean ice cream.', 'Milkshakes & Juices', 260, 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=900'),
  menuItem('Watermelon Mint Cooler', 'Fresh-pressed watermelon with lime and garden mint.', 'Milkshakes & Juices', 190, 'https://images.unsplash.com/photo-1513558161293-cdab765004c4?w=900'),
  menuItem('House Veggie Burger', 'Grilled garden patty, cheddar, lettuce and house sauce on a brioche bun.', 'Burgers & Sandwiches', 340, 'https://images.unsplash.com/photo-1520072959219-c595dc870360?w=900'),
  menuItem('Crispy Chicken Sandwich', 'Buttermilk chicken, slaw and pickles with pepper mayo.', 'Burgers & Sandwiches', 390, 'https://images.unsplash.com/photo-1606755962773-d324e0a13086?w=900'),
  menuItem('Roasted Tomato Panini', 'Sourdough pressed with roasted tomato, basil pesto and mozzarella.', 'Burgers & Sandwiches', 310, 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=900'),
  menuItem('Margherita Stone-Baked Pizza', 'Tomato, fresh mozzarella and basil on a crisp hand-stretched base.', 'Pizza & Pasta', 420, 'https://images.unsplash.com/photo-1579751626657-72bc17010498?w=900'),
  menuItem('Creamy Pesto Penne', 'Penne tossed with basil pesto, parmesan and toasted pine nuts.', 'Pizza & Pasta', 390, 'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?w=900'),
  menuItem('Spicy Arrabbiata Linguine', 'Linguine with slow-cooked tomato, garlic and a gentle chilli kick.', 'Pizza & Pasta', 370, 'https://images.unsplash.com/photo-1555949258-eb67b1ef0ceb?w=900'),
  menuItem('Truffle Parmesan Fries', 'Golden fries finished with parmesan and a touch of truffle oil.', 'Snacks & Sides', 210, 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=900'),
  menuItem('Crispy Cauliflower Bites', 'Crunchy florets tossed with smoked paprika and herb yogurt dip.', 'Snacks & Sides', 240, 'https://images.unsplash.com/photo-1568584711271-6c929fb49ab6?w=900'),
  menuItem('Garlic Herb Toast', 'Grilled country loaf with roasted garlic butter and parsley.', 'Snacks & Sides', 160, 'https://images.unsplash.com/photo-1619531040576-f9416740661c?w=900'),
  menuItem('Basque Cheesecake', 'Caramelized-top cheesecake with a soft, creamy centre.', 'Cakes & Desserts', 260, 'https://images.unsplash.com/photo-1508737027454-e6454ef45afd?w=900'),
  menuItem('Chocolate Fudge Brownie', 'Warm dark chocolate brownie served with vanilla cream.', 'Cakes & Desserts', 190, 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=900'),
  menuItem('Lemon Olive Oil Cake', 'Tender citrus cake finished with a light lemon glaze.', 'Cakes & Desserts', 220, 'https://images.unsplash.com/photo-1519869325930-281384150729?w=900'),
];

function getDemoManager() {
  const { DEMO_MANAGER_EMAIL: email, DEMO_MANAGER_PASSWORD: password } = process.env;
  if (!email || !password) return null;
  return {
    name: process.env.DEMO_MANAGER_NAME?.trim() || 'Café Manager',
    email: email.trim().toLowerCase(),
    password,
    role: 'manager',
  };
}

module.exports = { INITIAL_MENU_ITEMS, getDemoManager };
