import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  DailyUpdateMessage,
  GoldRates,
  LiveGoldRates,
  Order,
  Product,
  RealtimeEvent,
  SavingsScheme,
  SchemeApplication,
  ShopSettings,
  StorefrontSnapshot,
} from '../types';

const SNAPSHOT_CACHE_KEY = 'ajay_jewellers_snapshot_v1';

const BASE_DEFAULT_RATES: GoldRates = {
  k24: 12873,
  k22: 11800,
  k18: 9655,
  updatedLabel: '8 December 2026',
};

const DEFAULT_LIVE_RATES: LiveGoldRates = {
  ...BASE_DEFAULT_RATES,
  k24_10g: BASE_DEFAULT_RATES.k24 * 10,
  k22_10g: BASE_DEFAULT_RATES.k22 * 10,
  k18_10g: BASE_DEFAULT_RATES.k18 * 10,
  delta24: 0,
  delta22: 0,
  delta18: 0,
  delta24_10g: 0,
  delta22_10g: 0,
  delta18_10g: 0,
  net24: 0,
  net22: 0,
  net18: 0,
  net24_10g: 0,
  net22_10g: 0,
  net18_10g: 0,
  direction: 'flat',
  tickedAt: '',
};

const DEFAULT_SNAPSHOT: StorefrontSnapshot = {
  products: [],
  rates: BASE_DEFAULT_RATES,
  liveRates: DEFAULT_LIVE_RATES,
  settings: {
    shopName: 'AJAY JEWELLERS',
    banner: 'Free insured shipping on orders above ₹10,000 | Lifetime exchange on certified diamonds',
    sinceYear: '1998',
    phone: '+91 79037 85848',
    email: 'care@ajayjewellers.in',
    whatsapp: '917903785848',
    address: 'Khariya Basti Rd, PHED Colony, Araria, Bihar 854311',
    hours: 'Mon to Sat: 10:00 AM to 8:00 PM\nSunday: Closed',
    publicAppUrl: '',
    shopLocation: {
      placeId: 'ChIJ9T83v6CJ7zkRZy4LERwVw8c',
      name: 'AJAY JEWELLERS',
      formattedAddress: 'Khariya Basti Rd, PHED Colony, Araria, Bihar 854311',
      lat: 26.1379155,
      lng: 87.4664552,
      googleMapsUri: 'https://maps.google.com/?cid=14394372044295450215&g_mp=Cidnb29nbGUubWFwcy5wbGFjZXMudjEuUGxhY2VzLlNlYXJjaFRleHQQAhgEIAA',
    },
  },
  schemes: [],
  dailyUpdates: [],
};

function toLiveFallback(rates: GoldRates): LiveGoldRates {
  return {
    ...rates,
    k24_10g: rates.k24 * 10,
    k22_10g: rates.k22 * 10,
    k18_10g: rates.k18 * 10,
    delta24: 0,
    delta22: 0,
    delta18: 0,
    delta24_10g: 0,
    delta22_10g: 0,
    delta18_10g: 0,
    net24: 0,
    net22: 0,
    net18: 0,
    net24_10g: 0,
    net22_10g: 0,
    net18_10g: 0,
    direction: 'flat',
    tickedAt: rates.updatedAt || '',
  };
}

function loadCachedSnapshot(): StorefrontSnapshot {
  if (typeof window === 'undefined') return DEFAULT_SNAPSHOT;
  try {
    const raw = localStorage.getItem(SNAPSHOT_CACHE_KEY);
    if (!raw) return DEFAULT_SNAPSHOT;
    const parsed = JSON.parse(raw) as Partial<StorefrontSnapshot>;
    if (!parsed || !parsed.rates || !parsed.settings) return DEFAULT_SNAPSHOT;
    return {
      products: Array.isArray(parsed.products) ? parsed.products : [],
      rates: parsed.rates,
      liveRates: parsed.liveRates ?? toLiveFallback(parsed.rates),
      settings: parsed.settings,
      schemes: Array.isArray(parsed.schemes) ? parsed.schemes : [],
      dailyUpdates: Array.isArray(parsed.dailyUpdates) ? parsed.dailyUpdates : [],
    };
  } catch {
    return DEFAULT_SNAPSHOT;
  }
}

function persistCachedSnapshot(snapshot: StorefrontSnapshot) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SNAPSHOT_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore quota errors
  }
}

function ratesDiffer(a: GoldRates, b: GoldRates): boolean {
  return (
    a.k24 !== b.k24 ||
    a.k22 !== b.k22 ||
    a.k18 !== b.k18 ||
    a.updatedLabel !== b.updatedLabel ||
    (a.updatedAt || '') !== (b.updatedAt || '')
  );
}

interface UseStorefrontSyncOptions {
  onOrderEvent?: (eventType: 'order:created' | 'order:updated', order: Order) => void;
  onSchemeApplicationEvent?: (
    eventType: 'scheme_application:created' | 'scheme_application:updated',
    application: SchemeApplication
  ) => void;
  onDailyUpdateEvent?: (update: DailyUpdateMessage) => void;
  onCustomerReportEvent?: () => void;
}

export function useStorefrontSync(options?: UseStorefrontSyncOptions) {
  const [snapshot, setSnapshot] = useState<StorefrontSnapshot>(() => loadCachedSnapshot());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);

  const optionsRef = useRef(options);
  optionsRef.current = options;

  const updateSnapshot = useCallback(
    (updater: (prev: StorefrontSnapshot) => StorefrontSnapshot, persist = true) => {
      setSnapshot((prev) => {
        const next = updater(prev);
        if (persist) persistCachedSnapshot(next);
        return next;
      });
    },
    []
  );

  const fetchSnapshot = useCallback(async () => {
    try {
      const res = await fetch(`/api/storefront?t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!res.ok) throw new Error('Unable to load storefront catalog.');
      const data = (await res.json()) as StorefrontSnapshot;
      const normalized: StorefrontSnapshot = {
        ...data,
        liveRates: data.liveRates ?? toLiveFallback(data.rates),
      };
      setSnapshot(normalized);
      persistCachedSnapshot(normalized);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error loading storefront.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchLatestRates = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      const res = await fetch(`/api/rates?t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!res.ok) return;
      const data = (await res.json()) as GoldRates & { liveRates?: LiveGoldRates };
      if (!data?.k24 || !data?.k22 || !data?.k18) return;
      const baseRates: GoldRates = {
        k24: data.k24,
        k22: data.k22,
        k18: data.k18,
        updatedLabel: data.updatedLabel,
        updatedAt: data.updatedAt,
      };
      const nextLive = data.liveRates ?? toLiveFallback(baseRates);
      updateSnapshot((prev) => {
        const baseChanged = ratesDiffer(prev.rates, baseRates);
        const tickChanged = prev.liveRates?.tickedAt !== nextLive.tickedAt || prev.liveRates?.k24 !== nextLive.k24;
        if (!baseChanged && !tickChanged) return prev;
        return {
          ...prev,
          rates: baseChanged ? baseRates : prev.rates,
          liveRates: nextLive,
        };
      }, true);
    } catch {
      // Ignore transient network check errors
    }
  }, [updateSnapshot]);

  useEffect(() => {
    void fetchSnapshot();
  }, [fetchSnapshot]);

  useEffect(() => {
    let disposed = false;
    let source: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let reconnectDelay = 1500;

    const handleRealtimeEvent = (event: RealtimeEvent) => {
      switch (event.type) {
        case 'connected': {
          setLiveConnected(true);
          const payload = event.payload as
            | {
                ok?: boolean;
                rates?: GoldRates;
                liveRates?: LiveGoldRates;
                settings?: ShopSettings;
                dailyUpdates?: DailyUpdateMessage[];
              }
            | undefined;
          if (payload?.rates || payload?.liveRates || payload?.settings || payload?.dailyUpdates) {
            updateSnapshot((prev) => ({
              ...prev,
              rates: payload.rates ?? prev.rates,
              liveRates:
                payload.liveRates ?? (payload.rates ? toLiveFallback(payload.rates) : prev.liveRates),
              settings: payload.settings ?? prev.settings,
              dailyUpdates: payload.dailyUpdates ?? prev.dailyUpdates,
            }));
          }
          break;
        }
        case 'product:created': {
          const product = event.payload as Product;
          updateSnapshot((prev) => {
            if (prev.products.some((p) => p.id === product.id)) {
              return {
                ...prev,
                products: prev.products.map((p) => (p.id === product.id ? product : p)),
              };
            }
            return { ...prev, products: [product, ...prev.products] };
          });
          break;
        }
        case 'product:updated': {
          const product = event.payload as Product;
          updateSnapshot((prev) => ({
            ...prev,
            products: prev.products.map((p) => (p.id === product.id ? product : p)),
          }));
          break;
        }
        case 'product:deleted': {
          const { id } = event.payload as { id: string };
          updateSnapshot((prev) => ({
            ...prev,
            products: prev.products.filter((p) => p.id !== id),
          }));
          break;
        }
        case 'rates:updated': {
          const payload = event.payload as
            | { rates?: GoldRates; liveRates?: LiveGoldRates }
            | GoldRates;
          if ('rates' in payload && payload.rates) {
            updateSnapshot((prev) => ({
              ...prev,
              rates: payload.rates!,
              liveRates: payload.liveRates ?? toLiveFallback(payload.rates!),
            }));
          } else {
            const directRates = payload as GoldRates;
            updateSnapshot((prev) => ({
              ...prev,
              rates: directRates,
              liveRates: toLiveFallback(directRates),
            }));
          }
          break;
        }
        case 'rates:tick': {
          const liveRates = event.payload as LiveGoldRates;
          updateSnapshot((prev) => ({ ...prev, liveRates }), false);
          break;
        }
        case 'settings:updated': {
          const settings = event.payload as ShopSettings;
          updateSnapshot((prev) => ({ ...prev, settings }));
          break;
        }
        case 'schemes:updated': {
          const schemes = event.payload as SavingsScheme[];
          updateSnapshot((prev) => ({ ...prev, schemes }));
          break;
        }
        case 'order:created':
        case 'order:updated': {
          const order = event.payload as Order;
          optionsRef.current?.onOrderEvent?.(event.type, order);
          break;
        }
        case 'scheme_application:created':
        case 'scheme_application:updated': {
          const appItem = event.payload as SchemeApplication;
          optionsRef.current?.onSchemeApplicationEvent?.(event.type, appItem);
          break;
        }
        case 'daily_update:created': {
          const update = event.payload as DailyUpdateMessage;
          updateSnapshot((prev) => {
            const existing = prev.dailyUpdates ?? [];
            if (existing.some((u) => u.id === update.id)) return prev;
            return { ...prev, dailyUpdates: [update, ...existing].slice(0, 20) };
          });
          optionsRef.current?.onDailyUpdateEvent?.(update);
          optionsRef.current?.onCustomerReportEvent?.();
          break;
        }
        case 'customer:updated':
        case 'app_install:updated':
        case 'location:updated': {
          optionsRef.current?.onCustomerReportEvent?.();
          break;
        }
      }
    };

    const connectSse = () => {
      if (disposed) return;
      if (source && source.readyState !== EventSource.CLOSED) return;

      try {
        source = new EventSource('/api/events');
      } catch {
        setLiveConnected(false);
        return;
      }

      source.onopen = () => {
        reconnectDelay = 1500;
        setLiveConnected(true);
        void fetchSnapshot();
      };

      source.onerror = () => {
        setLiveConnected(false);
        if (source?.readyState === EventSource.CLOSED && !disposed) {
          source.close();
          source = null;
          if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
          const delay = reconnectDelay;
          reconnectDelay = Math.min(reconnectDelay * 2, 15000);
          reconnectTimer = window.setTimeout(() => {
            reconnectTimer = null;
            connectSse();
          }, delay);
        }
      };

      source.onmessage = (msg) => {
        try {
          const event = JSON.parse(msg.data) as RealtimeEvent;
          handleRealtimeEvent(event);
        } catch {
          // Ignore malformed keepalive frames
        }
      };
    };

    connectSse();

    // Resync immediately when installed mobile PWA returns to foreground or regains network
    const handleForegroundSync = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void fetchLatestRates();
      void fetchSnapshot();
      if (!source || source.readyState === EventSource.CLOSED) {
        reconnectDelay = 1500;
        connectSse();
      }
    };

    document.addEventListener('visibilitychange', handleForegroundSync);
    window.addEventListener('focus', handleForegroundSync);
    window.addEventListener('pageshow', handleForegroundSync);
    window.addEventListener('online', handleForegroundSync);

    // Lightweight foreground rate sync fallback for mobile carriers/proxies that drop SSE
    const rateSyncTimer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void fetchLatestRates();
    }, 6000);

    // Same-device instant cross-tab / PWA-to-browser channel
    let bc: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      bc = new BroadcastChannel('ajay_jewellers_sync');
      bc.onmessage = (ev) => {
        const msg = ev.data as {
          type?: string;
          payload?: { rates?: GoldRates; liveRates?: LiveGoldRates } | GoldRates;
        } | null;
        if (msg?.type === 'rates:updated' && msg.payload) {
          if ('rates' in msg.payload && msg.payload.rates) {
            const p = msg.payload;
            updateSnapshot((prev) => ({
              ...prev,
              rates: p.rates!,
              liveRates: p.liveRates ?? toLiveFallback(p.rates!),
            }));
          } else {
            const direct = msg.payload as GoldRates;
            updateSnapshot((prev) => ({
              ...prev,
              rates: direct,
              liveRates: toLiveFallback(direct),
            }));
          }
        }
      };
    }

    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      window.clearInterval(rateSyncTimer);
      source?.close();
      bc?.close();
      document.removeEventListener('visibilitychange', handleForegroundSync);
      window.removeEventListener('focus', handleForegroundSync);
      window.removeEventListener('pageshow', handleForegroundSync);
      window.removeEventListener('online', handleForegroundSync);
    };
  }, [fetchLatestRates, fetchSnapshot, updateSnapshot]);

  return {
    ...snapshot,
    liveRates: snapshot.liveRates ?? toLiveFallback(snapshot.rates),
    loading,
    error,
    liveConnected,
    refresh: fetchSnapshot,
  };
}
