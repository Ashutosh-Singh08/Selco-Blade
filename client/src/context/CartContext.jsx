import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import {
  acceptCurrentCartPrices,
  addCartItem as addAccountCartItem,
  clearAccountCart,
  getCart,
  mergeGuestCart,
  removeCartItem as removeAccountCartItem,
  updateCartItem as updateAccountCartItem
} from '../lib/api';
import { canPurchase, productCategoryName, productPrice } from '../lib/product';
import { isStaffUser } from '../lib/roles';

const GUEST_STORAGE_KEY = 'selco-guest-cart-v2';
const LEGACY_SHARED_STORAGE_KEY = 'selco-cart-v1';
const CartContext = createContext(null);

function readGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items) {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // A blocked/full localStorage should not crash the storefront.
  }
}


function consumeMergedGuestItems(mergedItems) {
  try {
    const current = readGuestCart();
    const mergedQuantities = new Map();
    for (const item of mergedItems || []) {
      mergedQuantities.set(
        String(item.productId),
        (mergedQuantities.get(String(item.productId)) || 0) + (Number(item.quantity) || 0)
      );
    }

    const remaining = current.flatMap((item) => {
      const consumed = mergedQuantities.get(String(item.productId)) || 0;
      if (!consumed) return [item];
      const quantity = (Number(item.quantity) || 0) - consumed;
      return quantity > 0 ? [{ ...item, quantity }] : [];
    });
    writeGuestCart(remaining);
  } catch {
    // Keep the guest cart if safe consumption cannot be calculated.
  }
}

function productSnapshot(product, quantity) {
  const moq = Math.max(Number(product.moq) || 1, 1);
  const qty = Math.max(Number(quantity) || moq, moq);
  const id = product._id || product.id;

  return {
    productId: id,
    slug: product.slug || id,
    name: product.name,
    category: productCategoryName(product),
    sellingMode: product.sellingMode,
    unitPrice: productPrice(product),
    currency: product.listedPrice?.currency || 'INR',
    moq,
    quantity: qty,
    image: product.images?.find((image) => image.isPrimary)?.url || product.images?.[0]?.url || null
  };
}

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState([]);
  const [ownerIdentity, setOwnerIdentity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestVersion = useRef(0);
  const syncRequest = useRef(null);
  const userId = user?._id || user?.id || null;
  const staff = isStaffUser(user);
  const currentIdentity = staff ? `STAFF:${userId}` : (userId || 'GUEST');

  const applyServerCart = useCallback((payload, identity) => {
    const nextItems = payload?.data?.items;
    setItems(Array.isArray(nextItems) ? nextItems : []);
    setOwnerIdentity(identity);
  }, []);

  // The old M3/M4 key mixed every user's cart in one browser-level bucket.
  // Discard it once so contaminated cart state cannot leak into the new guest/account model.
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_SHARED_STORAGE_KEY);
    } catch {
      // Ignore localStorage failures.
    }
  }, []);

  useEffect(() => {
    if (authLoading) return undefined;

    const version = ++requestVersion.current;
    let cancelled = false;

    async function syncCartForIdentity() {
      setLoading(true);
      setError('');

      if (staff) {
        if (!cancelled && version === requestVersion.current) {
          setItems([]);
          setOwnerIdentity(`STAFF:${userId}`);
          setLoading(false);
        }
        return;
      }

      if (!user) {
        const guestItems = readGuestCart();
        if (!cancelled && version === requestVersion.current) {
          setItems(guestItems);
          setOwnerIdentity('GUEST');
          setLoading(false);
        }
        return;
      }

      try {
        const guestItems = readGuestCart();
        const syncKey = `${userId}:${guestItems.map((item) => `${item.productId}:${item.quantity}`).join('|')}`;

        // React StrictMode intentionally runs effects twice in development. Reuse the
        // same in-flight merge request so guest quantities cannot be merged twice.
        if (!syncRequest.current || syncRequest.current.key !== syncKey) {
          syncRequest.current = {
            key: syncKey,
            promise: guestItems.length ? mergeGuestCart(guestItems) : getCart()
          };
        }

        const currentSync = syncRequest.current;
        const payload = await currentSync.promise;

        // A successful login merge transfers only the quantities that were sent.
        // Do this once even if StrictMode has two effect continuations waiting on
        // the same request, and preserve any new guest items added meanwhile.
        if (guestItems.length && !currentSync.guestConsumed) {
          currentSync.guestConsumed = true;
          consumeMergedGuestItems(guestItems);
        }
        if (syncRequest.current === currentSync) syncRequest.current = null;

        if (cancelled || version !== requestVersion.current) return;
        applyServerCart(payload, userId);
      } catch (requestError) {
        syncRequest.current = null;
        if (cancelled || version !== requestVersion.current) return;
        setItems([]);
        setError(requestError.message || 'Could not load your account cart.');
      } finally {
        if (!cancelled && version === requestVersion.current) setLoading(false);
      }
    }

    syncCartForIdentity();
    return () => {
      cancelled = true;
    };
  }, [authLoading, userId, staff, applyServerCart]);

  const addItem = useCallback(async (product, quantity) => {
    if (staff || !canPurchase(product)) return false;
    const snapshot = productSnapshot(product, quantity);

    setError('');
    if (!user) {
      const current = readGuestCart();
      const existing = current.find((item) => item.productId === snapshot.productId);
      const next = !existing
        ? [...current, snapshot]
        : current.map((item) => item.productId === snapshot.productId
          ? { ...item, ...snapshot, quantity: item.quantity + snapshot.quantity }
          : item);
      writeGuestCart(next);
      setItems(next);
      setOwnerIdentity('GUEST');
      return true;
    }

    try {
      const payload = await addAccountCartItem(snapshot.productId, snapshot.quantity);
      applyServerCart(payload, userId);
      return true;
    } catch (requestError) {
      setError(requestError.message || 'Could not add this product to your cart.');
      return false;
    }
  }, [staff, user, userId, applyServerCart]);

  const updateQuantity = useCallback(async (productId, quantity) => {
    if (staff) return false;
    setError('');

    if (!user) {
      const current = readGuestCart();
      const currentItem = current.find((item) => item.productId === productId);
      if (!currentItem) return false;
      const nextQuantity = Math.max(Number(quantity) || currentItem.moq, currentItem.moq);
      const next = current.map((item) => item.productId === productId
        ? { ...item, quantity: nextQuantity }
        : item);
      writeGuestCart(next);
      setItems(next);
      setOwnerIdentity('GUEST');
      return true;
    }

    const currentItem = items.find((item) => item.productId === productId);
    if (!currentItem) return false;
    const nextQuantity = Math.max(Number(quantity) || currentItem.moq, currentItem.moq);

    try {
      const payload = await updateAccountCartItem(productId, nextQuantity);
      applyServerCart(payload, userId);
      return true;
    } catch (requestError) {
      setError(requestError.message || 'Could not update cart quantity.');
      return false;
    }
  }, [staff, items, user, userId, applyServerCart]);

  const removeItem = useCallback(async (productId) => {
    if (staff) return false;
    setError('');
    if (!user) {
      const next = readGuestCart().filter((item) => item.productId !== productId);
      writeGuestCart(next);
      setItems(next);
      setOwnerIdentity('GUEST');
      return true;
    }

    try {
      const payload = await removeAccountCartItem(productId);
      applyServerCart(payload, userId);
      return true;
    } catch (requestError) {
      setError(requestError.message || 'Could not remove this cart item.');
      return false;
    }
  }, [staff, user, userId, applyServerCart]);

  const clearCart = useCallback(async () => {
    if (staff) return false;
    setError('');
    if (!user) {
      setItems([]);
      setOwnerIdentity('GUEST');
      writeGuestCart([]);
      return true;
    }

    try {
      const payload = await clearAccountCart();
      applyServerCart(payload, userId);
      return true;
    } catch (requestError) {
      setError(requestError.message || 'Could not clear your cart.');
      return false;
    }
  }, [staff, user, userId, applyServerCart]);


  const acceptPriceChanges = useCallback(async () => {
    if (!user || staff) return false;
    setError('');
    try {
      const payload = await acceptCurrentCartPrices();
      applyServerCart(payload, userId);
      return true;
    } catch (requestError) {
      setError(requestError.message || 'Could not accept the updated cart information.');
      return false;
    }
  }, [staff, user, userId, applyServerCart]);

  const visibleItems = ownerIdentity === currentIdentity ? items : [];
  const identityChanging = ownerIdentity !== currentIdentity;

  const itemCount = useMemo(() => visibleItems.reduce((sum, item) => sum + item.quantity, 0), [visibleItems]);
  const subtotal = useMemo(() => visibleItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0), [visibleItems]);

  const value = useMemo(() => ({
    items: visibleItems,
    itemCount,
    subtotal,
    loading: loading || authLoading || identityChanging,
    error,
    mode: staff ? 'STAFF' : (user ? 'ACCOUNT' : 'GUEST'),
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    acceptPriceChanges
  }), [visibleItems, itemCount, subtotal, loading, authLoading, identityChanging, error, user, staff, addItem, updateQuantity, removeItem, clearCart, acceptPriceChanges]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error('useCart must be used inside CartProvider');
  return value;
}
