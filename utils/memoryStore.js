import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

function makeObjectId() {
  return crypto.randomBytes(12).toString('hex');
}

function isValidObjectId(id) {
  return /^[a-f0-9]{24}$/i.test(id);
}

function makeCastError(pathName, value) {
  const err = new Error(`Cast to ObjectId failed for value "${value}" at path "${pathName}"`);
  err.name = 'CastError';
  err.path = pathName;
  err.value = value;
  return err;
}

function makeDuplicateKeyError(email) {
  const err = new Error(`Duplicate key error on email: ${email}`);
  err.code = 11000;
  err.keyValue = { email };
  return err;
}

function makeValidationError(message) {
  const err = new Error(message);
  err.name = 'ValidationError';
  return err;
}

const VALID_CATEGORIES = new Set([
  'Espresso',
  'Cold Coffee',
  'Pour-Over',
  'Tea & Matcha',
  'Seasonal',
]);

const VALID_STATUSES = new Set(['Pending', 'Brewing', 'Ready', 'Completed']);

export const memoryStore = {
  users: [],
  drinks: [],
  orders: [],

  createUser(data, callback) {
    let email;
    try {
      email = data.email.trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        callback(makeValidationError('Please provide a valid email address'));
        return;
      }
      if (this.users.some((u) => u.email === email)) {
        callback(makeDuplicateKeyError(email));
        return;
      }
    } catch (error) {
      callback(error);
      return;
    }

    bcrypt.genSalt(10, (saltError, salt) => {
      if (saltError) return callback(saltError);
      bcrypt.hash(data.password, salt, (hashError, hashedPassword) => {
        if (hashError) return callback(hashError);
        try {
          const now = new Date();
          const user = {
            _id: makeObjectId(),
            name: data.name.trim(),
            email,
            password: hashedPassword,
            role: data.role === 'manager' ? 'manager' : 'customer',
            createdAt: now,
            updatedAt: now,
          };
          this.users.push(user);
          callback(null, {
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
          });
        } catch (error) {
          callback(error);
        }
      });
    });
  },

  findUserByEmail(email) {
    const normalized = email.trim().toLowerCase();
    return this.users.find((u) => u.email === normalized) ?? null;
  },

  findUserById(id) {
    if (!isValidObjectId(id)) {
      throw makeCastError('_id', id);
    }
    const user = this.users.find((u) => u._id === id);
    if (!user) return null;
    return {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  },

  listUsers() {
    return this.users
      .map((user) => ({
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  },

  findDrinks(filters) {
    let list = [...this.drinks];

    if (filters.category && filters.category !== 'All') {
      list = list.filter((d) => d.category === filters.category);
    }
    if (typeof filters.isIced === 'boolean') {
      list = list.filter((d) => d.isIced === filters.isIced);
    }
    if (filters.search && filters.search.trim().length > 0) {
      const escaped = filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      list = list.filter(
        (d) =>
          regex.test(d.name) ||
          regex.test(d.description) ||
          regex.test(d.category) ||
          regex.test(d.tastingNotes) ||
          d.tags.some((t) => regex.test(t))
      );
    }

    switch (filters.sort) {
      case 'price':
        list.sort((a, b) => a.price - b.price);
        break;
      case '-price':
        list.sort((a, b) => b.price - a.price);
        break;
      case 'name':
        list.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case '-name':
        list.sort((a, b) => b.name.localeCompare(a.name));
        break;
      default:
        list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        break;
    }

    return list;
  },

  findDrinkById(id) {
    if (!isValidObjectId(id)) {
      throw makeCastError('_id', id);
    }
    return this.drinks.find((d) => d._id === id) ?? null;
  },

  createDrink(data) {
    if (!data.name || !data.description || !data.category || typeof data.price !== 'number') {
      throw makeValidationError('Name, description, category, and price are required');
    }
    if (!VALID_CATEGORIES.has(data.category)) {
      throw makeValidationError('Invalid drink category');
    }
    if (data.price < 20 || data.price > 10000) {
      throw makeValidationError('Price must be between ₹20 and ₹10,000');
    }
    const now = new Date();
    const drink = {
      _id: makeObjectId(),
      name: data.name.trim(),
      description: data.description.trim(),
      category: data.category,
      price: Number(data.price.toFixed(2)),
      isIced: Boolean(data.isIced),
      tags: Array.isArray(data.tags) ? data.tags.map((t) => String(t).trim()).filter(Boolean) : [],
      inStock: data.inStock !== undefined ? Boolean(data.inStock) : true,
      imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl.trim() : '',
      tastingNotes: typeof data.tastingNotes === 'string' ? data.tastingNotes.trim() : '',
      sizeOz: typeof data.sizeOz === 'number' ? data.sizeOz : 12,
      createdAt: now,
      updatedAt: now,
    };
    this.drinks.unshift(drink);
    return drink;
  },

  updateDrink(id, updates) {
    if (!isValidObjectId(id)) {
      throw makeCastError('_id', id);
    }
    const idx = this.drinks.findIndex((d) => d._id === id);
    if (idx === -1) return null;
    if (updates.category && !VALID_CATEGORIES.has(updates.category)) {
      throw makeValidationError('Invalid drink category');
    }
    if (updates.price !== undefined && (updates.price < 20 || updates.price > 10000)) {
      throw makeValidationError('Price must be between ₹20 and ₹10,000');
    }
    const existing = this.drinks[idx];
    const updated = {
      ...existing,
      ...(updates.name !== undefined ? { name: updates.name.trim() } : {}),
      ...(updates.description !== undefined ? { description: updates.description.trim() } : {}),
      ...(updates.category !== undefined ? { category: updates.category } : {}),
      ...(updates.price !== undefined ? { price: Number(updates.price.toFixed(2)) } : {}),
      ...(updates.isIced !== undefined ? { isIced: Boolean(updates.isIced) } : {}),
      ...(updates.tags !== undefined
        ? { tags: updates.tags.map((t) => String(t).trim()).filter(Boolean) }
        : {}),
      ...(updates.inStock !== undefined ? { inStock: Boolean(updates.inStock) } : {}),
      ...(updates.imageUrl !== undefined ? { imageUrl: updates.imageUrl.trim() } : {}),
      ...(updates.tastingNotes !== undefined ? { tastingNotes: updates.tastingNotes.trim() } : {}),
      ...(updates.sizeOz !== undefined ? { sizeOz: updates.sizeOz } : {}),
      updatedAt: new Date(),
    };
    this.drinks[idx] = updated;
    return updated;
  },

  deleteDrink(id) {
    if (!isValidObjectId(id)) {
      throw makeCastError('_id', id);
    }
    const idx = this.drinks.findIndex((d) => d._id === id);
    if (idx === -1) return null;
    const [removed] = this.drinks.splice(idx, 1);
    return removed;
  },

  createOrder(data) {
    if (!data.items || data.items.length === 0) {
      throw makeValidationError('Order must contain at least one item');
    }
    const now = data.createdAt ?? new Date();
    const order = {
      _id: makeObjectId(),
      orderNumber: data.orderNumber,
      user: data.user,
      customerName: data.customerName,
      items: data.items,
      totalPrice: Number(data.totalPrice.toFixed(2)),
      status: data.status && VALID_STATUSES.has(data.status) ? data.status : 'Pending',
      notes: data.notes ?? '',
      createdAt: now,
      updatedAt: now,
    };
    this.orders.unshift(order);
    return order;
  },

  findOrders(filter) {
    let list = [...this.orders];
    if (filter?.userId) {
      list = list.filter((o) => o.user === filter.userId);
    }
    if (filter?.status) {
      list = list.filter((o) => o.status === filter.status);
    }
    return list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  },

  updateOrderStatus(id, status) {
    if (!isValidObjectId(id)) {
      throw makeCastError('_id', id);
    }
    if (!VALID_STATUSES.has(status)) {
      throw makeValidationError('Invalid order status');
    }
    const order = this.orders.find((o) => o._id === id);
    if (!order) return null;
    order.status = status;
    order.updatedAt = new Date();
    return order;
  },
};
