'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { LangCode, TRANSLATIONS } from '@/i18n/translations';
import { apiFetch } from '@/lib/api';
import { createClient } from '@/utils/supabase/client';

export interface CartItem {
  productId: string;
  name: string;
  priceInr: number;
  image: string;
  sellerId: string;
  shopName: string;
  district: string;
  quantity: number;
}

export interface UserSession {
  id: string;
  name: string;
  mobile?: string | null;
  email?: string | null;
  role: 'BUYER' | 'SELLER' | 'ADMIN';
  language?: string;
  addressLine?: string | null;
  city?: string | null;
  district?: string | null;
  state?: string | null;
  pincode?: string | null;
  seller?: any;
}

interface AppContextValue {
  lang: LangCode;
  setLang: (l: LangCode) => void;
  t: (key: string) => string;
  user: UserSession | null;
  token: string | null;
  setAuth: (token: string, user: UserSession) => void;
  refreshMe: () => Promise<void>;
  logout: () => Promise<void>;
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, 'quantity'>, qty?: number) => void;
  updateCartQty: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  wishlist: any[];
  isLiked: (productId: string) => boolean;
  toggleWishlist: (product: any) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LangCode>('en');
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserSession | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<any[]>([]);

  const loadSupabaseSession = async () => {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user) {
      if (typeof window !== 'undefined') {
        const rawSeller = localStorage.getItem('kalasetu_verified_seller');
        if (rawSeller) {
          try {
            const parsed = JSON.parse(rawSeller);
            if (parsed?.email) {
              setToken('verified-seller-session');
              setUser({
                id: parsed.userId || parsed.id,
                name: parsed.makerName || parsed.shopName || parsed.email,
                email: parsed.email,
                mobile: parsed.phone || null,
                role: 'SELLER',
              });
              return;
            }
          } catch {
            // ignore
          }
        }
        const rawBuyer = localStorage.getItem('kalasetu_verified_buyer');
        if (rawBuyer) {
          try {
            const parsed = JSON.parse(rawBuyer);
            if (parsed?.email) {
              setToken('verified-buyer-session');
              setUser({
                id: parsed.id,
                name: parsed.name || parsed.email,
                email: parsed.email,
                mobile: parsed.mobile || null,
                role: 'BUYER',
              });
              return;
            }
          } catch {
            // ignore
          }
        }
      }
      setToken(null);
      setUser(null);
      return;
    }

    setToken(session.access_token);
    if (typeof window !== 'undefined') {
      const pendingRole = localStorage.getItem('kalasetu_pending_oauth_role');
      if (pendingRole === 'SELLER') {
        localStorage.removeItem('kalasetu_pending_oauth_role');
        if (session.user.user_metadata?.role !== 'SELLER') {
          await supabase.auth.updateUser({ data: { role: 'SELLER' } }).catch(() => undefined);
        }
      } else if (pendingRole) {
        localStorage.removeItem('kalasetu_pending_oauth_role');
      }
    }
    try {
      const me = await apiFetch<UserSession>('/auth/me');
      setUser(me);
    } catch {
      const u = session.user;
      setUser({
        id: u.id,
        name: u.user_metadata?.name || u.email || 'KalaSetu User',
        email: u.email || null,
        mobile: u.phone || null,
        role: (u.user_metadata?.role as 'BUYER' | 'SELLER' | 'ADMIN') || 'BUYER',
      });
    }
  };

  useEffect(() => {
    const savedLang = localStorage.getItem('kalasetu_lang') as LangCode | null;
    if (savedLang && TRANSLATIONS[savedLang]) setLangState(savedLang);

    const savedCart = localStorage.getItem('kalasetu_cart');
    if (savedCart) {
      try {
        setCart(JSON.parse(savedCart));
      } catch {
        // ignore
      }
    }

    loadSupabaseSession();

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        loadSupabaseSession();
      } else {
        setToken(null);
        setUser(null);
      }
    });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }

    return () => subscription.unsubscribe();
  }, []);

  const setLang = (l: LangCode) => {
    setLangState(l);
    localStorage.setItem('kalasetu_lang', l);
  };

  const t = (key: string) => TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || key;

  const setAuth = (newToken: string, newUser: UserSession) => {
    setToken(newToken);
    setUser(newUser);
  };

  const refreshMe = async () => {
    await loadSupabaseSession();
  };

  const logout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    if (typeof window !== 'undefined') {
      localStorage.removeItem('kalasetu_verified_seller');
      localStorage.removeItem('kalasetu_verified_buyer');
    }
    setToken(null);
    setUser(null);
  };

  const persistCart = (next: CartItem[]) => {
    setCart(next);
    localStorage.setItem('kalasetu_cart', JSON.stringify(next));
  };

  const addToCart = (item: Omit<CartItem, 'quantity'>, qty = 1) => {
    const existing = cart.find((c) => c.productId === item.productId);
    if (existing) {
      persistCart(
        cart.map((c) =>
          c.productId === item.productId ? { ...c, quantity: c.quantity + qty } : c,
        ),
      );
    } else {
      persistCart([...cart, { ...item, quantity: qty }]);
    }
  };

  const updateCartQty = (productId: string, qty: number) => {
    if (qty <= 0) {
      persistCart(cart.filter((c) => c.productId !== productId));
    } else {
      persistCart(cart.map((c) => (c.productId === productId ? { ...c, quantity: qty } : c)));
    }
  };

  const removeFromCart = (productId: string) => {
    persistCart(cart.filter((c) => c.productId !== productId));
  };

  const clearCart = () => persistCart([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const key = `kalasetu_wishlist_${user?.id || 'guest'}`;
    try {
      const local = localStorage.getItem(key);
      setWishlist(local ? JSON.parse(local) : []);
    } catch {
      setWishlist([]);
    }
    if (user?.id) {
      fetch(`/api/wishlist?userId=${encodeURIComponent(user.id)}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.items) && d.items.length > 0) {
            setWishlist(d.items);
            localStorage.setItem(key, JSON.stringify(d.items));
          }
        })
        .catch(() => undefined);
    }
  }, [user?.id]);

  const isLiked = (productId: string) => wishlist.some((p) => p.id === productId);

  const toggleWishlist = async (product: any) => {
    if (!product?.id) return;
    const key = `kalasetu_wishlist_${user?.id || 'guest'}`;
    const exists = wishlist.some((p) => p.id === product.id);
    const next = exists ? wishlist.filter((p) => p.id !== product.id) : [product, ...wishlist];
    setWishlist(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem(key, JSON.stringify(next));
    }
    if (user?.id) {
      fetch('/api/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, product }),
      }).catch(() => undefined);
    }
  };

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t,
        user,
        token,
        setAuth,
        refreshMe,
        logout,
        cart,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        wishlist,
        isLiked,
        toggleWishlist,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
