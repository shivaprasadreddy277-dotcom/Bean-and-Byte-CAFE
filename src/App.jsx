/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Search, ShoppingBag } from 'lucide-react';
import { api } from './api.js';
import { AuthModal } from './components/AuthModal.jsx';
import { CartDrawer } from './components/CartDrawer.jsx';
import { CustomizeModal } from './components/CustomizeModal.jsx';
import { DrinkArtwork } from './components/DrinkArtwork.jsx';
import { ManagerDashboard } from './components/ManagerDashboard.jsx';
import { OrderTracker } from './components/OrderTracker.jsx';
import { calculateUnitPrice, DRINK_CATEGORIES, formatINR } from './constants.js';

const HERO_IMAGE = '/src/assets/images/hero_coffee_bar_1797751229088.jpg';

export default function App() {
  const [view, setView] = useState('menu');

  // Auth held in React memory
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authContextMsg, setAuthContextMsg] = useState(undefined);

  // Storefront filters
  const [category, setCategory] = useState('All');
  const [tempFilter, setTempFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState('featured');

  // Data state
  const [drinks, setDrinks] = useState([]);
  const [allDrinks, setAllDrinks] = useState([]);
  const [loadingDrinks, setLoadingDrinks] = useState(true);
  const [drinksError, setDrinksError] = useState('');

  // Customization & cart
  const [selectedDrink, setSelectedDrink] = useState(null);
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);

  // Customer orders
  const [myOrders, setMyOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Toast feedback
  const [toast, setToast] = useState(null);
  const menuRef = useRef(null);

  const showToast = useCallback((message, tone = 'success') => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  // Debounce live search query
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 200);
    return () => clearTimeout(timer);
  }, [search]);

  const loadDrinks = useCallback((callback = () => {}) => {
    setLoadingDrinks(true);
    setDrinksError('');
    api.fetchDrinks(
      {
        category,
        isIced: tempFilter,
        search: debouncedSearch,
        sort: sortBy,
      },
      (err, res) => {
        if (err) {
          setDrinksError(err instanceof Error ? err.message : 'Unable to load menu.');
          setLoadingDrinks(false);
          callback(err);
          return;
        }
        setDrinks(res.data);
        setLoadingDrinks(false);
        callback(null, res);
      }
    );
  }, [category, tempFilter, debouncedSearch, sortBy]);

  const loadAllDrinks = useCallback((callback = () => {}) => {
    api.fetchDrinks({}, (err, res) => {
      if (err) {
        callback(err);
        return;
      }
      setAllDrinks(res.data);
      callback(null, res);
    });
  }, []);

  useEffect(() => {
    void loadDrinks();
  }, [loadDrinks]);

  useEffect(() => {
    // The background catalog refresh has no user-facing error state.
    loadAllDrinks(() => {});
  }, [loadAllDrinks]);

  const loadMyOrders = useCallback((options = {}, callback = () => {}) => {
    const { silent = false } = options;
    if (!token) {
      callback(null);
      return;
    }
    if (!silent) setLoadingOrders(true);
    api.fetchMyOrders(token, (err, res) => {
      if (err) {
        showToast(err instanceof Error ? err.message : 'Unable to load orders.', 'error');
      } else {
        setMyOrders(res.data);
      }
      if (!silent) setLoadingOrders(false);
      callback(err, res);
    });
  }, [token, showToast]);

  useEffect(() => {
    if (view !== 'orders' || !token) return undefined;

    void loadMyOrders();
    const refreshTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadMyOrders({ silent: true });
      }
    }, 10000);

    return () => clearInterval(refreshTimer);
  }, [view, token, loadMyOrders]);

  const handleAuthSuccess = (newToken, newUser) => {
    setToken(newToken);
    setUser(newUser);
    setAuthContextMsg(undefined);
    showToast(`Welcome, ${newUser.name}.`, 'success');
    if (newUser.role === 'manager' && view === 'menu' && cart.length === 0) {
      setView('manage');
    }
  };

  const handleSignOut = () => {
    setToken(null);
    setUser(null);
    setMyOrders([]);
    if (view === 'manage') {
      setView('menu');
    }
    showToast('Signed out.', 'success');
  };

  const addToCart = (drink, quantity, customizations) => {
    const sortedSyrups = [...customizations.syrups].sort();
    const key = `${drink._id}|${customizations.milk}|${customizations.extraShot}|${sortedSyrups.join(',')}`;
    const unitPrice = calculateUnitPrice(drink.price, {
      ...customizations,
      syrups: sortedSyrups,
    });

    setCart((prev) => {
      const idx = prev.findIndex((item) => item.key === key);
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(20, next[idx].quantity + quantity),
        };
        return next;
      }
      return [
        ...prev,
        {
          key,
          drink,
          quantity,
          unitPrice,
          customizations: { ...customizations, syrups: sortedSyrups },
        },
      ];
    });
    showToast(`Added ${drink.name} to bag.`, 'success');
  };

  const handleQuickAdd = (drink) => {
    addToCart(drink, 1, {
      milk: drink.category === 'Pour-Over' || drink.category === 'Cold Coffee' ? 'No Milk' : 'Whole Milk',
      extraShot: false,
      syrups: [],
    });
  };

  const handleUpdateCartQty = (key, delta) => {
    setCart((prev) =>
      prev
        .map((item) => (item.key === key ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (key) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const handleCheckout = (notes, paymentMethod, callback = () => {}) => {
    if (!token) {
      setAuthContextMsg('Sign in to complete your order and track its status.');
      setAuthModalOpen(true);
      callback(null);
      return;
    }
    setPlacingOrder(true);
    api.placeOrder(
      token,
      {
        items: cart.map((item) => ({
          drinkId: item.drink._id,
          quantity: item.quantity,
          customizations: item.customizations,
        })),
        notes,
        paymentMethod,
      },
      (err, res) => {
        if (err) {
          showToast(err instanceof Error ? err.message : 'Checkout failed.', 'error');
          setPlacingOrder(false);
          callback(err);
          return;
        }
        setCart([]);
        setCartOpen(false);
        showToast(`Order ${res.data.orderNumber} sent to the bar.`, 'success');
        setView('orders');
        loadMyOrders({}, () => {
          setPlacingOrder(false);
          callback(null, res);
        });
      }
    );
  };

  const refreshCatalogs = (callback = () => {}) => {
    let remaining = 2;
    let firstError = null;
    const onCatalogLoaded = (error) => {
      if (error && !firstError) firstError = error;
      remaining -= 1;
      if (remaining === 0) callback(firstError);
    };
    loadDrinks(onCatalogLoaded);
    loadAllDrinks(onCatalogLoaded);
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const scrollToMenu = () => {
    setView('menu');
    setTimeout(() => {
      menuRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-[#1C1917] flex flex-col">
      {/* Top Bar Contract: strictly 3 zones, gap-8, single-line controls */}
      <header className="sticky top-0 z-40 border-b border-[#E5E2DC] bg-[#FAF9F7]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setView('menu')}
            className="font-display text-xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0"
          >
            Bean &amp; Byte
          </button>

          {/* Zone 2: 4 clean single-line navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]">
            <button
              type="button"
              onClick={() => setView('menu')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#1C1917] ${
                view === 'menu' ? 'text-[#1C1917] underline underline-offset-8 decoration-[#6B4226]' : ''
              }`}
            >
              Menu
            </button>
            <button
              type="button"
              onClick={() => setView('orders')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#1C1917] ${
                view === 'orders' ? 'text-[#1C1917] underline underline-offset-8 decoration-[#6B4226]' : ''
              }`}
            >
              My Orders
            </button>
            {user?.role === 'manager' && (
              <button
                type="button"
                onClick={() => setView('manage')}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#1C1917] ${
                  view === 'manage' ? 'text-[#1C1917] underline underline-offset-8 decoration-[#6B4226]' : ''
                }`}
              >
                Dashboard
              </button>
            )}
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="whitespace-nowrap shrink-0 transition-colors hover:text-[#1C1917]"
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthContextMsg(undefined);
                  setAuthModalOpen(true);
                }}
                className="whitespace-nowrap shrink-0 transition-colors hover:text-[#1C1917]"
              >
                Sign In
              </button>
            )}
          </nav>

          {/* Zone 3: 1 primary action button */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#6B4226] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#52321C] whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Bag</span>
              <span className="font-mono text-xs tabular-nums">({cartCount})</span>
            </button>
          </div>
        </div>

        {/* Compact mobile nav row kept slim within sticky budget */}
        <div className="flex md:hidden items-center justify-around border-t border-[#E5E2DC] px-4 py-2 text-xs font-medium text-[#57534E]">
          <button
            type="button"
            onClick={() => setView('menu')}
            className={view === 'menu' ? 'text-[#1C1917] font-semibold' : ''}
          >
            Menu
          </button>
          <button
            type="button"
            onClick={() => setView('orders')}
            className={view === 'orders' ? 'text-[#1C1917] font-semibold' : ''}
          >
            Orders
          </button>
          {user?.role === 'manager' && (
            <button
              type="button"
              onClick={() => setView('manage')}
              className={view === 'manage' ? 'text-[#1C1917] font-semibold' : ''}
            >
              Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={user ? handleSignOut : () => setAuthModalOpen(true)}
          >
            {user ? 'Sign Out' : 'Sign In'}
          </button>
        </div>
      </header>

      <main className="flex-1">
        {view === 'menu' && (
          <>
            {/* Editorial Split Hero */}
            <section className="mx-auto max-w-6xl px-6 pt-10 pb-12 lg:pt-14">
              <div className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
                <div className="flex flex-col justify-center lg:col-span-5">
                  <p className="text-xs font-medium text-[#57534E]">
                    Neighborhood Roastery · Maple &amp; Fourth
                  </p>
                  <h1 className="mt-3 font-display text-[clamp(2.5rem,4.4vw,3.6rem)] font-medium leading-[1.08] tracking-[-0.02em] text-[#1C1917] text-balance">
                    Small-batch coffee, poured calm and unhurried.
                  </h1>
                  <p className="mt-5 max-w-[44ch] text-base leading-relaxed text-[#57534E]">
                    Single-origin espresso, slow-steeped cold brew, and whisked Uji matcha crafted
                    to order for pickup at our walnut counter.
                  </p>
                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={scrollToMenu}
                      className="rounded-lg bg-[#6B4226] px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-[#52321C] whitespace-nowrap"
                    >
                      Explore Menu
                    </button>
                    <button
                      type="button"
                      onClick={() => setView('orders')}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1C1917] transition-colors hover:text-[#6B4226] whitespace-nowrap"
                    >
                      <span>Track an order</span>
                      <ArrowUpRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <div className="h-full overflow-hidden rounded-xl border border-[#E5E2DC] bg-[#F2F0EC]">
                    <img
                      src={HERO_IMAGE}
                      alt="Barista pouring coffee at the Bean & Byte walnut espresso bar"
                      referrerPolicy="no-referrer"
                      className="aspect-[16/10] w-full object-cover lg:aspect-auto lg:h-full"
                    />
                  </div>
                </div>
              </div>

              {/* Quiet 4-column craft details below hero split */}
              <div className="mt-10 grid grid-cols-2 gap-6 border-y border-[#E5E2DC] py-6 sm:grid-cols-4">
                <div>
                  <p className="text-sm font-semibold text-[#1C1917]">Daily Roasting</p>
                  <p className="mt-1 text-xs text-[#57534E]">Washed &amp; natural micro-lots</p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#1C1917]">18-Hour Cold Steep</p>
                  <p className="mt-1 text-xs text-[#57534E]">Filtered soft water extraction</p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#1C1917]">Local Milk &amp; Oat</p>
                  <p className="mt-1 text-xs text-[#57534E]">Grass-fed &amp; barista blends</p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#1C1917]">Open Daily</p>
                  <p className="mt-1 font-mono text-xs tabular-nums text-[#57534E]">
                    7:00 AM – 6:00 PM
                  </p>
                </div>
              </div>
            </section>

            {/* Menu Explorer */}
            <section ref={menuRef} id="menu" className="mx-auto max-w-6xl px-6 py-8 pb-16">
              <div className="flex flex-col gap-6">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h2 className="font-display text-3xl font-medium text-[#1C1917]">The Menu</h2>
                    <p className="mt-1 text-sm text-[#57534E]">
                      All prices in Indian Rupees (INR). Customize milk, shots, and house syrups.
                    </p>
                  </div>
                  <p className="font-mono text-xs tabular-nums text-[#78716C]">
                    {drinks.length} {drinks.length === 1 ? 'offering' : 'offerings'}
                  </p>
                </div>

                {/* Filter Controls Bar */}
                <div className="flex flex-col gap-4 border-y border-[#E5E2DC] py-4 lg:flex-row lg:items-center lg:justify-between">
                  {/* Category Tabs */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {['All', ...DRINK_CATEGORIES].map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
                          category === cat
                            ? 'bg-[#1C1917] text-white'
                            : 'text-[#57534E] hover:bg-[#F2F0EC] hover:text-[#1C1917]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* Temp, Search, Sort */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex rounded-lg bg-[#F2F0EC] p-0.5">
                      {[
                        { id: 'all', label: 'All' },
                        { id: 'hot', label: 'Hot' },
                        { id: 'iced', label: 'Iced' },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setTempFilter(t.id)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            tempFilter === t.id
                              ? 'bg-[#FFFFFF] text-[#1C1917] shadow-sm'
                              : 'text-[#57534E] hover:text-[#1C1917]'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative flex-1 sm:w-52 sm:flex-none">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
                      <input
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search drinks..."
                        aria-label="Search coffee menu"
                        className="w-full rounded-lg border border-[#E5E2DC] bg-[#FFFFFF] py-1.5 pl-9 pr-3 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#6B4226] focus:outline-none focus:ring-2 focus:ring-[#6B4226]/20"
                      />
                    </div>

                    <select
                      aria-label="Sort drinks"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="rounded-lg border border-[#E5E2DC] bg-[#FFFFFF] px-3 py-1.5 text-sm text-[#1C1917] focus:border-[#6B4226] focus:outline-none"
                    >
                      <option value="featured">Featured</option>
                      <option value="price">Price: Low to High</option>
                      <option value="-price">Price: High to Low</option>
                      <option value="name">Name: A–Z</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Error State */}
              {drinksError && (
                <div className="mt-8 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-5 text-sm text-[#991B1B]">
                  {drinksError}
                </div>
              )}

              {/* Loading Skeletons */}
              {loadingDrinks ? (
                <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div
                      key={n}
                      className="h-[360px] animate-pulse rounded-xl border border-[#E5E2DC] bg-[#F2F0EC]"
                    />
                  ))}
                </div>
              ) : drinks.length === 0 ? (
                <div className="mt-8 rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] px-6 py-16 text-center">
                  <p className="font-display text-xl text-[#1C1917]">No drinks match your search</p>
                  <p className="mt-1.5 text-sm text-[#57534E]">
                    Try clearing your search term or selecting a different category.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCategory('All');
                      setTempFilter('all');
                      setSearch('');
                      setSortBy('featured');
                    }}
                    className="mt-5 rounded-lg border border-[#E5E2DC] px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#F2F0EC]"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {drinks.map((drink) => (
                    <article
                      key={drink._id}
                      className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <button
                        type="button"
                        onClick={() => drink.inStock && setSelectedDrink(drink)}
                        disabled={!drink.inStock}
                        className="block text-left disabled:cursor-not-allowed"
                      >
                        <DrinkArtwork drink={drink} />
                      </button>

                      <div className="flex flex-1 flex-col p-5">
                        {/* Clean unboxed metadata (zero-pill discipline) */}
                        <p className="text-xs text-[#57534E]">
                          {drink.category}
                          <span aria-hidden="true"> · </span>
                          {drink.isIced ? 'Iced' : 'Hot'}
                          {!drink.inStock && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="font-medium text-[#991B1B]">Sold out</span>
                            </>
                          )}
                        </p>

                        <h3 className="mt-1.5 font-display text-xl font-medium text-[#1C1917]">
                          {drink.name}
                        </h3>

                        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#57534E]">
                          {drink.description}
                        </p>

                        {drink.tags.length > 0 && (
                          <p className="mt-2.5 text-xs text-[#78716C]">
                            {drink.tags.slice(0, 2).join(' · ')}
                          </p>
                        )}

                        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                          <span className="font-mono text-base font-medium tabular-nums text-[#1C1917]">
                            {formatINR(drink.price)}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={!drink.inStock}
                              onClick={() => setSelectedDrink(drink)}
                              className="rounded-lg border border-[#E5E2DC] px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#F2F0EC] disabled:opacity-50 whitespace-nowrap"
                            >
                              Customize
                            </button>
                            <button
                              type="button"
                              disabled={!drink.inStock}
                              onClick={() => handleQuickAdd(drink)}
                              className="rounded-lg bg-[#6B4226] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#52321C] disabled:opacity-50 whitespace-nowrap"
                            >
                              Add
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* Quiet Craft Story Band */}
            <section className="border-t border-[#E5E2DC] bg-[#F2F0EC]/70">
              <div className="mx-auto grid max-w-6xl gap-8 px-6 py-16 md:grid-cols-12 md:items-center">
                <div className="md:col-span-5">
                  <h2 className="font-display text-3xl font-medium text-[#1C1917] text-balance">
                    Roasted for clarity, poured for the block.
                  </h2>
                </div>
                <div className="space-y-4 text-sm leading-relaxed text-[#57534E] md:col-span-7">
                  <p>
                    We keep a focused seasonal menu so every shot is dialed fresh each morning.
                    Our house syrups—cardamom, brown butter maple, and smoked vanilla—are simmered
                    in small pans right behind the bar.
                  </p>
                  <p className="text-xs text-[#78716C]">
                    418 Maple Street · Free pickup orders ready in 5 to 8 minutes · Manager portal
                    available via Sign In
                  </p>
                </div>
              </div>
            </section>
          </>
        )}

        {view === 'orders' && (
          <OrderTracker
            user={user}
            orders={myOrders}
            loading={loadingOrders}
            onRefresh={() => void loadMyOrders()}
            onOpenAuth={() => {
              setAuthContextMsg('Sign in to view your live order status.');
              setAuthModalOpen(true);
            }}
            onBrowseMenu={scrollToMenu}
          />
        )}

        {view === 'manage' && token && user?.role === 'manager' && (
          <ManagerDashboard
            token={token}
            drinks={allDrinks.length > 0 ? allDrinks : drinks}
            onDrinksChanged={refreshCatalogs}
            onToast={showToast}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E5E2DC] bg-[#FAF9F7]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-8 text-xs text-[#57534E]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-display text-sm font-semibold text-[#1C1917]">
              Bean &amp; Byte
            </span>
            <span aria-hidden="true">·</span>
            <span>418 Maple Street</span>
            <span aria-hidden="true">·</span>
            <span>Daily 7 AM – 6 PM</span>
          </div>
          <p>© {new Date().getFullYear()} Bean &amp; Byte Coffee Shop · Prices in INR (₹)</p>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <CustomizeModal
        drink={selectedDrink}
        onClose={() => setSelectedDrink(null)}
        onAddToCart={addToCart}
      />

      <CartDrawer
        isOpen={cartOpen}
        items={cart}
        user={user}
        submitting={placingOrder}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onCheckout={handleCheckout}
        onOpenAuth={() => {
          setCartOpen(false);
          setAuthContextMsg('Sign in to complete your order and track its status.');
          setAuthModalOpen(true);
        }}
      />

      <AuthModal
        isOpen={authModalOpen}
        contextMessage={authContextMsg}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`animate-fade-up fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg border px-4 py-2.5 text-sm font-medium shadow-lg whitespace-nowrap ${
            toast.tone === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#1C1917] bg-[#1C1917] text-white'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
