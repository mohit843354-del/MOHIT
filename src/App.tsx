import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import { Bell, Sparkles, X } from 'lucide-react';
import type {
  CustomerLocationInfo,
  CustomerProfile,
  DailyUpdateMessage,
  Order,
  Product,
  SchemeApplication,
  StaffRole,
} from './types';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useStorefrontSync } from './hooks/useStorefrontSync';
import { Storefront } from './components/Storefront';
import { BagCheckoutDrawer, type BagLineItem } from './components/BagCheckoutDrawer';
import { OrderTrackerDrawer } from './components/OrderTrackerDrawer';
import { ProductDetailModal } from './components/ProductDetailModal';
import { StaffLoginModal } from './components/StaffLoginModal';
import { StaffWorkspace } from './components/ManagerDashboard';
import { OfflineIndicator } from './components/PWAInstallButton';
import { QRScannerModal } from './components/QRScannerModal';
import { JewelleryAssistantDrawer } from './components/JewelleryAssistantDrawer';
import { reverseGeocodeArea } from './components/ShopGoogleMapSection';
import {
  CustomerMobileLoginModal,
  DailyUpdatesDrawer,
  LocationPromptModal,
} from './components/CustomerEngagement';
import { buildBullionCatalog } from './data/bullionCatalog';
import { findProductByScanToken, normalizePolicyCode } from './utils/qrParser';

const BAG_STORAGE_KEY = 'ajay_jewellers_bag_v1';
const RECENT_ORDERS_KEY = 'ajay_jewellers_recent_orders_v1';
const STAFF_TOKEN_KEY = 'ajay_jewellers_staff_token_v1';
const CUSTOMER_PROFILE_KEY = 'ajay_customer_profile_v1';
const CUSTOMER_LOCATION_KEY = 'ajay_customer_location_v1';
const LAST_SEEN_UPDATE_KEY = 'ajay_last_seen_update_v1';
const LOCATION_PROMPT_SESSION_KEY = 'ajay_location_asked_session_v1';

const MAPS_API_KEY =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';

function MapsGeocoderBridge({
  onReady,
}: {
  onReady: (lib: google.maps.GeocodingLibrary | null) => void;
}) {
  const geocodingLib = useMapsLibrary('geocoding');
  useEffect(() => {
    onReady(geocodingLib);
  }, [geocodingLib, onReady]);
  return null;
}

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  const hasMapsKey = Boolean(MAPS_API_KEY);

  return (
    <>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {hasMapsKey ? (
        <APIProvider apiKey={MAPS_API_KEY} language="en" region="IN">
          <AppContent hasMapsKey={true} />
        </APIProvider>
      ) : (
        <AppContent hasMapsKey={false} />
      )}
    </>
  );
}

function AppContent({ hasMapsKey }: { hasMapsKey: boolean }) {
  const { deviceId, isStandaloneApp } = usePWAInstall();
  const [geocodingLib, setGeocodingLib] = useState<google.maps.GeocodingLibrary | null>(null);

  const [latestOrderEvent, setLatestOrderEvent] = useState<{
    type: 'order:created' | 'order:updated';
    order: Order;
  } | null>(null);
  const [latestSchemeEvent, setLatestSchemeEvent] = useState<{
    type: 'scheme_application:created' | 'scheme_application:updated';
    application: SchemeApplication;
  } | null>(null);
  const [customerReportNonce, setCustomerReportNonce] = useState(0);
  const [dailyToast, setDailyToast] = useState<DailyUpdateMessage | null>(null);

  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(() => {
    try {
      const saved = localStorage.getItem(CUSTOMER_PROFILE_KEY);
      return saved ? (JSON.parse(saved) as CustomerProfile) : null;
    } catch {
      return null;
    }
  });

  const [customerLocation, setCustomerLocation] = useState<CustomerLocationInfo | null>(() => {
    try {
      const saved = localStorage.getItem(CUSTOMER_LOCATION_KEY);
      return saved ? (JSON.parse(saved) as CustomerLocationInfo) : null;
    } catch {
      return null;
    }
  });

  const [lastSeenUpdateId, setLastSeenUpdateId] = useState<string>(() => {
    try {
      return localStorage.getItem(LAST_SEEN_UPDATE_KEY) || '';
    } catch {
      return '';
    }
  });

  const customerProfileRef = useRef(customerProfile);
  customerProfileRef.current = customerProfile;

  const syncCallbacks = useMemo(
    () => ({
      onOrderEvent: (type: 'order:created' | 'order:updated', order: Order) => {
        setLatestOrderEvent({ type, order });
      },
      onSchemeApplicationEvent: (
        type: 'scheme_application:created' | 'scheme_application:updated',
        application: SchemeApplication
      ) => {
        setLatestSchemeEvent({ type, application });
      },
      onDailyUpdateEvent: (update: DailyUpdateMessage) => {
        setDailyToast(update);
        const cust = customerProfileRef.current;
        if (
          cust?.subscribedDailyUpdates &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(update.title, {
              body: update.message,
              icon: '/assets/aistudio/IMG-20261209-WA0000_7293e612.jpg',
            });
          } catch {
            // ignore notification errors in constrained webviews
          }
        }
      },
      onCustomerReportEvent: () => {
        setCustomerReportNonce((n) => n + 1);
      },
    }),
    []
  );

  const {
    products,
    rates,
    liveRates,
    settings,
    schemes,
    dailyUpdates = [],
    loading,
    liveConnected,
  } = useStorefrontSync(syncCallbacks);

  const bullionCatalog = useMemo(
    () => buildBullionCatalog(liveRates ?? rates),
    [liveRates, rates]
  );

  const allCatalogProducts = useMemo(
    () => [...products, ...bullionCatalog.map((item) => item.product)],
    [products, bullionCatalog]
  );

  // Shopping Bag state persisted in localStorage
  const [rawBag, setRawBag] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem(BAG_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  const [recentOrderIds, setRecentOrderIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(RECENT_ORDERS_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(rawBag));
    } catch {
      // ignore storage quota errors
    }
  }, [rawBag]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_ORDERS_KEY, JSON.stringify(recentOrderIds));
    } catch {
      // ignore storage quota errors
    }
  }, [recentOrderIds]);

  useEffect(() => {
    try {
      if (customerProfile) {
        localStorage.setItem(CUSTOMER_PROFILE_KEY, JSON.stringify(customerProfile));
      } else {
        localStorage.removeItem(CUSTOMER_PROFILE_KEY);
      }
    } catch {
      // ignore storage quota errors
    }
  }, [customerProfile]);

  useEffect(() => {
    try {
      if (customerLocation) {
        localStorage.setItem(CUSTOMER_LOCATION_KEY, JSON.stringify(customerLocation));
      }
    } catch {
      // ignore storage quota errors
    }
  }, [customerLocation]);

  // Silently sync saved customer phone session with server (keeps daily updates + app login synced)
  const syncedStartupPhoneRef = useRef(false);
  useEffect(() => {
    if (syncedStartupPhoneRef.current) return;
    const saved = customerProfileRef.current;
    if (!saved?.phone) return;
    syncedStartupPhoneRef.current = true;
    fetch('/api/customers/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: saved.phone,
        name: saved.name,
        deviceId,
        isStandalone: isStandaloneApp,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.customer) {
          setCustomerProfile(data.customer as CustomerProfile);
        }
      })
      .catch(() => {
        // ignore offline startup check
      });
  }, [deviceId, isStandaloneApp]);

  // Drawers & Modals
  const [bagOpen, setBagOpen] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [trackerQuery, setTrackerQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [scannerState, setScannerState] = useState<{
    open: boolean;
    hint: 'all' | 'product' | 'policy' | 'order';
  }>({ open: false, hint: 'all' });
  const [policyScanTrigger, setPolicyScanTrigger] = useState<{
    code: string;
    nonce: number;
  } | null>(null);
  const [staffLoginOpen, setStaffLoginOpen] = useState(() =>
    typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')
  );

  // Location prompt & Customer Login / Daily Updates modals
  const [locationPromptOpen, setLocationPromptOpen] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [customerLoginOpen, setCustomerLoginOpen] = useState(false);
  const [dailyUpdatesOpen, setDailyUpdatesOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);

  // Staff Session State
  const [staffSession, setStaffSession] = useState<{ token: string; role: StaffRole } | null>(
    null
  );
  const [workspaceMode, setWorkspaceMode] = useState<'storefront' | 'staff'>('storefront');

  // Prompt customer for mobile number login immediately when launched as downloaded standalone app
  const appLoginPromptedRef = useRef(false);
  useEffect(() => {
    if (appLoginPromptedRef.current) return;
    if (!isStandaloneApp || customerProfile || workspaceMode === 'staff') return;
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) return;
    appLoginPromptedRef.current = true;
    const timer = window.setTimeout(() => {
      setCustomerLoginOpen(true);
    }, 550);
    return () => window.clearTimeout(timer);
  }, [isStandaloneApp, customerProfile, workspaceMode]);

  // Ask visitor/app user for location gracefully on open (once per session unless already shared)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (workspaceMode === 'staff' || window.location.pathname.startsWith('/admin')) return;
    if (customerLocation || customerLoginOpen) return;
    try {
      if (sessionStorage.getItem(LOCATION_PROMPT_SESSION_KEY) === '1') return;
    } catch {
      // continue
    }
    const timer = window.setTimeout(() => {
      setLocationPromptOpen(true);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [customerLocation, customerLoginOpen, workspaceMode]);

  const dismissLocationPrompt = useCallback(() => {
    setLocationPromptOpen(false);
    try {
      sessionStorage.setItem(LOCATION_PROMPT_SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  const requestGeolocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError('Location is not supported in this browser.');
      return;
    }
    setLocationLoading(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const accuracyMeters = Math.round(position.coords.accuracy);
        const areaLabel = await reverseGeocodeArea(geocodingLib, lat, lng);

        try {
          const res = await fetch('/api/customers/location', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              deviceId,
              customerPhone: customerProfileRef.current?.phone,
              lat,
              lng,
              areaLabel,
              accuracyMeters,
              source: 'gps',
            }),
          });
          const data = await res.json();
          const locInfo: CustomerLocationInfo = {
            lat,
            lng,
            areaLabel: data?.areaLabel || areaLabel,
            accuracyMeters,
            distanceKm: typeof data?.distanceKm === 'number' ? data.distanceKm : undefined,
            source: 'gps',
            updatedAt: data?.updatedAt || new Date().toISOString(),
          };
          setCustomerLocation(locInfo);
          if (customerProfileRef.current) {
            setCustomerProfile((prev) => (prev ? { ...prev, lastLocation: locInfo } : prev));
          }
          dismissLocationPrompt();
        } catch {
          const fallbackInfo: CustomerLocationInfo = {
            lat,
            lng,
            areaLabel,
            accuracyMeters,
            source: 'gps',
            updatedAt: new Date().toISOString(),
          };
          setCustomerLocation(fallbackInfo);
          dismissLocationPrompt();
        } finally {
          setLocationLoading(false);
        }
      },
      (err) => {
        setLocationLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError('Location permission denied. You can enable it in browser settings.');
        } else {
          setLocationError('Could not detect GPS location right now. Please try again.');
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  }, [deviceId, geocodingLib, dismissLocationPrompt]);

  // Handle incoming ?sku=, ?policy=, and ?order= QR deep-links
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const skuParam = params.get('sku') || params.get('product');
    const policyParam = params.get('policy');
    const orderParam = params.get('order');

    let changed = false;

    if (policyParam) {
      setPolicyScanTrigger({
        code: normalizePolicyCode(policyParam),
        nonce: Date.now(),
      });
      params.delete('policy');
      changed = true;
    }

    if (orderParam) {
      setTrackerQuery(orderParam.trim().toUpperCase());
      setTrackerOpen(true);
      params.delete('order');
      changed = true;
    }

    if (skuParam && allCatalogProducts.length > 0) {
      const matched = findProductByScanToken(skuParam, allCatalogProducts);
      if (matched) {
        setSelectedProduct(matched);
      }
      params.delete('sku');
      params.delete('product');
      changed = true;
    }

    if (changed) {
      const remaining = params.toString();
      const nextUrl = `${window.location.pathname}${remaining ? `?${remaining}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [allCatalogProducts]);

  // Restore staff token session if present and valid
  useEffect(() => {
    const savedToken = sessionStorage.getItem(STAFF_TOKEN_KEY);
    if (!savedToken) return;
    fetch('/api/auth/session', {
      headers: { Authorization: `Bearer ${savedToken}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.role) {
          setStaffSession({ token: savedToken, role: data.role as StaffRole });
          if (window.location.pathname.startsWith('/admin')) {
            setStaffLoginOpen(false);
            setWorkspaceMode('staff');
          }
        } else {
          sessionStorage.removeItem(STAFF_TOKEN_KEY);
        }
      })
      .catch(() => {
        sessionStorage.removeItem(STAFF_TOKEN_KEY);
      });
  }, []);

  // Reconcile bag items against live product & bullion inventory
  const bagItems: BagLineItem[] = useMemo(() => {
    const list: BagLineItem[] = [];
    for (const [productId, qty] of Object.entries(rawBag)) {
      const product = allCatalogProducts.find((p) => p.id === productId);
      if (product && product.stock > 0 && qty > 0) {
        list.push({ product, quantity: Math.min(qty, product.stock) });
      }
    }
    return list;
  }, [rawBag, allCatalogProducts]);

  const bagCount = useMemo(
    () => bagItems.reduce((sum, item) => sum + item.quantity, 0),
    [bagItems]
  );

  const unreadDailyCount = useMemo(() => {
    if (!dailyUpdates.length) return 0;
    if (!lastSeenUpdateId) return Math.min(dailyUpdates.length, 9);
    const idx = dailyUpdates.findIndex((u) => u.id === lastSeenUpdateId);
    return idx === -1 ? Math.min(dailyUpdates.length, 9) : idx;
  }, [dailyUpdates, lastSeenUpdateId]);

  const markUpdatesSeen = useCallback(() => {
    const latestId = dailyUpdates[0]?.id;
    if (!latestId) return;
    setLastSeenUpdateId(latestId);
    try {
      localStorage.setItem(LAST_SEEN_UPDATE_KEY, latestId);
    } catch {
      // ignore storage errors
    }
    if (customerProfileRef.current?.phone) {
      void fetch('/api/customers/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: customerProfileRef.current.phone,
          lastSeenUpdateId: latestId,
        }),
      }).catch(() => {});
    }
  }, [dailyUpdates]);

  const handleOpenDailyUpdates = useCallback(() => {
    setDailyUpdatesOpen(true);
    setDailyToast(null);
    markUpdatesSeen();
  }, [markUpdatesSeen]);

  const handleToggleDailySubscription = useCallback(async (nextValue: boolean) => {
    const cust = customerProfileRef.current;
    if (!cust) return;
    setCustomerProfile((prev) => (prev ? { ...prev, subscribedDailyUpdates: nextValue } : prev));
    try {
      await fetch('/api/customers/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: cust.phone,
          subscribedDailyUpdates: nextValue,
        }),
      });
    } catch {
      // ignore transient error
    }
  }, []);

  const handleAddToBag = useCallback((product: Product) => {
    setRawBag((prev) => {
      const current = prev[product.id] ?? 0;
      if (current >= product.stock) return prev;
      return { ...prev, [product.id]: current + 1 };
    });
    setBagOpen(true);
  }, []);

  const handleUpdateQty = useCallback(
    (productId: string, delta: number) => {
      const product = allCatalogProducts.find((p) => p.id === productId);
      if (!product) return;
      setRawBag((prev) => {
        const nextQty = (prev[productId] ?? 0) + delta;
        if (nextQty <= 0) {
          const copy = { ...prev };
          delete copy[productId];
          return copy;
        }
        return { ...prev, [productId]: Math.min(nextQty, product.stock) };
      });
    },
    [allCatalogProducts]
  );

  const handleRemoveItem = useCallback((productId: string) => {
    setRawBag((prev) => {
      const copy = { ...prev };
      delete copy[productId];
      return copy;
    });
  }, []);

  const handleOrderSuccess = useCallback((order: Order) => {
    setRawBag({});
    setRecentOrderIds((prev) => [order.id, ...prev.filter((id) => id !== order.id)].slice(0, 6));
  }, []);

  const handleOpenStaffPortal = useCallback(() => {
    if (staffSession) {
      setWorkspaceMode('staff');
    } else {
      setStaffLoginOpen(true);
    }
  }, [staffSession]);

  if (workspaceMode === 'staff' && staffSession) {
    return (
      <>
        {hasMapsKey && <MapsGeocoderBridge onReady={setGeocodingLib} />}
        <StaffWorkspace
          token={staffSession.token}
          role={staffSession.role}
          products={products}
          rates={rates}
          liveRates={liveRates}
          settings={settings}
          schemes={schemes}
          hasMapsKey={hasMapsKey}
          liveConnected={liveConnected}
          customerReportNonce={customerReportNonce}
          latestOrderEvent={latestOrderEvent}
          latestSchemeEvent={latestSchemeEvent}
          onExitToStorefront={() => setWorkspaceMode('storefront')}
          onLogout={() => {
            sessionStorage.removeItem(STAFF_TOKEN_KEY);
            setStaffSession(null);
            setWorkspaceMode('storefront');
          }}
          onSessionExpired={() => {
            sessionStorage.removeItem(STAFF_TOKEN_KEY);
            setStaffSession(null);
            setStaffLoginOpen(true);
          }}
        />
      </>
    );
  }

  return (
    <>
      {hasMapsKey && <MapsGeocoderBridge onReady={setGeocodingLib} />}

      <Storefront
        products={products}
        bullionCatalog={bullionCatalog}
        rates={rates}
        liveRates={liveRates}
        settings={settings}
        schemes={schemes}
        loading={loading}
        bagCount={bagCount}
        bagQuantities={rawBag}
        hasMapsKey={hasMapsKey}
        customerLocation={customerLocation}
        locationLoading={locationLoading}
        customerProfile={customerProfile}
        unreadDailyCount={unreadDailyCount}
        externalPolicyLookup={policyScanTrigger}
        onAddToBag={handleAddToBag}
        onSelectProduct={setSelectedProduct}
        onOpenBag={() => setBagOpen(true)}
        onOpenTracker={() => {
          setTrackerQuery(recentOrderIds[0] || '');
          setTrackerOpen(true);
        }}
        onOpenStaffPortal={handleOpenStaffPortal}
        onOpenScanner={(hint = 'all') => setScannerState({ open: true, hint })}
        onRequestLocation={requestGeolocation}
        onOpenCustomerLogin={() => setCustomerLoginOpen(true)}
        onOpenDailyUpdates={handleOpenDailyUpdates}
        onOpenAssistant={() => setAssistantOpen(true)}
      />

      {/* Live Daily Update Toast Banner */}
      {dailyToast && (
        <div className="fixed bottom-20 right-4 z-40 max-w-sm bg-white border border-[#832729] shadow-2xl p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#832729]">
              <Bell className="w-4 h-4 text-[#b88635] shrink-0" />
              <span>{dailyToast.title}</span>
            </div>
            <button
              type="button"
              onClick={() => setDailyToast(null)}
              className="p-0.5 text-[#6d5c5a] hover:text-[#2b1d1d] cursor-pointer"
              aria-label="Dismiss update alert"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-[#2b1d1d] line-clamp-2">{dailyToast.message}</p>
          <button
            type="button"
            onClick={handleOpenDailyUpdates}
            className="text-xs font-medium text-[#832729] underline underline-offset-4 cursor-pointer"
          >
            Read Full Daily Update
          </button>
        </div>
      )}

      <LocationPromptModal
        open={locationPromptOpen && !customerLoginOpen}
        shopName={settings.shopName}
        loading={locationLoading}
        error={locationError}
        onAllowLocation={requestGeolocation}
        onDismiss={dismissLocationPrompt}
      />

      <CustomerMobileLoginModal
        open={customerLoginOpen}
        shopName={settings.shopName}
        isStandaloneApp={isStandaloneApp}
        deviceId={deviceId}
        customerLocation={customerLocation}
        existingCustomer={customerProfile}
        liveRates={liveRates}
        onSuccess={(cust, updates) => {
          setCustomerProfile(cust);
          setCustomerLoginOpen(false);
          if (updates.length > 0) {
            setDailyUpdatesOpen(true);
            markUpdatesSeen();
          }
        }}
        onClose={() => setCustomerLoginOpen(false)}
      />

      <DailyUpdatesDrawer
        open={dailyUpdatesOpen}
        shopName={settings.shopName}
        updates={dailyUpdates}
        customer={customerProfile}
        customerLocation={customerLocation}
        liveRates={liveRates}
        onClose={() => setDailyUpdatesOpen(false)}
        onOpenMobileLogin={() => {
          setDailyUpdatesOpen(false);
          setCustomerLoginOpen(true);
        }}
        onRequestLocation={requestGeolocation}
        onToggleDailySubscription={(next) => void handleToggleDailySubscription(next)}
      />

      <ProductDetailModal
        product={selectedProduct}
        publicAppUrl={settings.publicAppUrl}
        onClose={() => setSelectedProduct(null)}
        onAddToBag={handleAddToBag}
        bagQty={selectedProduct ? rawBag[selectedProduct.id] ?? 0 : 0}
      />

      <BagCheckoutDrawer
        open={bagOpen}
        onClose={() => setBagOpen(false)}
        items={bagItems}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onOrderSuccess={handleOrderSuccess}
        onOpenTracker={(orderId) => {
          setTrackerQuery(orderId);
          setTrackerOpen(true);
        }}
      />

      <OrderTrackerDrawer
        open={trackerOpen}
        onClose={() => setTrackerOpen(false)}
        onOpenScanner={() => setScannerState({ open: true, hint: 'order' })}
        initialQuery={trackerQuery}
        recentOrderIds={recentOrderIds}
        latestRealtimeOrder={latestOrderEvent?.order ?? null}
      />

      <QRScannerModal
        open={scannerState.open}
        modeHint={scannerState.hint}
        onClose={() => setScannerState((prev) => ({ ...prev, open: false }))}
        products={allCatalogProducts}
        onNavigateProduct={(product) => setSelectedProduct(product)}
        onNavigatePolicy={(code) => setPolicyScanTrigger({ code, nonce: Date.now() })}
        onNavigateOrder={(orderIdOrPhone) => {
          setTrackerQuery(orderIdOrPhone);
          setTrackerOpen(true);
        }}
        onOpenInstall={() => {
          window.dispatchEvent(new CustomEvent('ajay:open-install-guide'));
        }}
      />

      <StaffLoginModal
        open={staffLoginOpen}
        onClose={() => setStaffLoginOpen(false)}
        onSuccess={(token, role) => {
          sessionStorage.setItem(STAFF_TOKEN_KEY, token);
          setStaffSession({ token, role });
          setStaffLoginOpen(false);
          setWorkspaceMode('staff');
        }}
      />

      {!assistantOpen && (
        <button
          type="button"
          onClick={() => setAssistantOpen(true)}
          className="fixed bottom-5 right-5 z-30 px-4 py-3 bg-[#832729] hover:bg-[#5d1a1c] text-white border border-[#eed7a1]/60 shadow-xl flex items-center gap-2 text-xs uppercase tracking-[0.14em] font-medium transition-colors cursor-pointer"
          aria-label="Open Ajay Jewellers AI Concierge"
        >
          <Sparkles className="w-4 h-4 text-[#eed7a1]" />
          <span>AI Concierge</span>
        </button>
      )}

      <JewelleryAssistantDrawer
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        settings={settings}
        rates={rates}
        liveRates={liveRates ?? null}
        allProducts={allCatalogProducts}
        bagQuantities={rawBag}
        customerProfile={customerProfile}
        customerLocation={customerLocation}
        onSelectProduct={setSelectedProduct}
        onAddToBag={handleAddToBag}
        onNavigateSection={(sectionId) => {
          const el = document.getElementById(sectionId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }}
      />

      <OfflineIndicator />
    </>
  );
}
