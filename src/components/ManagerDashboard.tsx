import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Box,
  Coins,
  Download,
  ImagePlus,
  LogOut,
  MapPin,
  PackageCheck,
  Plus,
  Search,
  Send,
  Settings,
  Smartphone,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  CustomerProfile,
  CustomerReportResponse,
  GoldRates,
  LiveGoldRates,
  Order,
  OrderStatus,
  Product,
  SavingsScheme,
  SchemeApplication,
  ShopSettings,
  StaffRole,
} from '../types';
import { formatDateTime, formatINR, ORDER_STATUS_META } from '../utils/format';
import { AppQRCodeCard } from './AppQRCode';
import { JewelleryMedia } from './JewelleryMedia';
import { ShopLocationPicker } from './ShopGoogleMapSection';
import { UploaderView } from './UploaderView';

type StaffTab = 'orders' | 'inventory' | 'uploader' | 'rates' | 'customers' | 'settings';

interface StaffWorkspaceProps {
  token: string;
  role: StaffRole;
  products: Product[];
  rates: GoldRates;
  liveRates?: LiveGoldRates;
  settings: ShopSettings;
  schemes: SavingsScheme[];
  hasMapsKey: boolean;
  liveConnected: boolean;
  customerReportNonce?: number;
  latestOrderEvent: { type: 'order:created' | 'order:updated'; order: Order } | null;
  latestSchemeEvent: {
    type: 'scheme_application:created' | 'scheme_application:updated';
    application: SchemeApplication;
  } | null;
  onExitToStorefront: () => void;
  onLogout: () => void;
  onSessionExpired?: () => void;
}

export function StaffWorkspace({
  token,
  role,
  products,
  rates,
  liveRates,
  settings,
  schemes,
  hasMapsKey,
  customerReportNonce = 0,
  latestOrderEvent,
  latestSchemeEvent,
  onExitToStorefront,
  onLogout,
  onSessionExpired,
}: StaffWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<StaffTab>(
    role === 'manager' ? 'orders' : 'uploader'
  );
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Manager data state
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(role === 'manager');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [orderNoteDraft, setOrderNoteDraft] = useState('');
  const [newOrderAlert, setNewOrderAlert] = useState<string | null>(null);
  const [updatingOrderIds, setUpdatingOrderIds] = useState<Record<string, boolean>>({});
  const [orderActionFeedback, setOrderActionFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Inventory filter state
  const [invSearch, setInvSearch] = useState('');
  const [invCategory, setInvCategory] = useState<string>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [invFeedback, setInvFeedback] = useState<string | null>(null);

  // Gold Rates draft state
  const [rate24, setRate24] = useState(String(rates.k24));
  const [rate22, setRate22] = useState(String(rates.k22));
  const [rate18, setRate18] = useState(String(rates.k18));
  const [rateUpdatedLabel, setRateUpdatedLabel] = useState(rates.updatedLabel);
  const [ratesStatus, setRatesStatus] = useState<string | null>(null);

  // Shop Settings + PINs + Schemes draft state
  const [shopDraft, setShopDraft] = useState<ShopSettings & { managerPin: string; uploaderPin: string }>({
    ...settings,
    managerPin: '',
    uploaderPin: '',
  });
  const [schemesDraft, setSchemesDraft] = useState<SavingsScheme[]>(schemes);
  const [schemeApps, setSchemeApps] = useState<SchemeApplication[]>([]);
  const [settingsStatus, setSettingsStatus] = useState<string | null>(null);

  // Customer App Downloads, Logins, Locations & Daily Updates state
  const [customerReport, setCustomerReport] = useState<CustomerReportResponse | null>(null);
  const [customerView, setCustomerView] = useState<'customers' | 'downloads' | 'locations' | 'updates'>('customers');
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomerPhone, setSelectedCustomerPhone] = useState<string | null>(null);
  const [dailyTitle, setDailyTitle] = useState("Today's Ajay Jewellers Gold Rate & Collection Update");
  const [dailyMessage, setDailyMessage] = useState('');
  const [dailyIncludeRates, setDailyIncludeRates] = useState(true);
  const [dailySending, setDailySending] = useState(false);
  const [dailySendStatus, setDailySendStatus] = useState<string | null>(null);

  useEffect(() => {
    setRate24(String(rates.k24));
    setRate22(String(rates.k22));
    setRate18(String(rates.k18));
    setRateUpdatedLabel(rates.updatedLabel);
  }, [rates]);

  useEffect(() => {
    setSchemesDraft(schemes);
  }, [schemes]);

  useEffect(() => {
    setShopDraft((prev) => ({
      ...settings,
      managerPin: prev.managerPin || '',
      uploaderPin: prev.uploaderPin || '',
    }));
  }, [settings]);

  const loadCustomerReport = useCallback(async () => {
    if (role !== 'manager') return;
    try {
      const res = await fetch('/api/admin/customers-report', {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onSessionExpired?.();
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as CustomerReportResponse;
        setCustomerReport(data);
      }
    } catch {
      // ignore transient poll failure
    }
  }, [role, token, onSessionExpired]);

  const loadManagerData = useCallback(async () => {
    if (role !== 'manager') return;
    setOrdersLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [ordRes, setRes, appRes, custRes] = await Promise.all([
        fetch('/api/admin/orders', { cache: 'no-store', headers }),
        fetch('/api/admin/settings', { cache: 'no-store', headers }),
        fetch('/api/admin/scheme-applications', { cache: 'no-store', headers }),
        fetch('/api/admin/customers-report', { cache: 'no-store', headers }),
      ]);
      if (
        ordRes.status === 401 ||
        setRes.status === 401 ||
        appRes.status === 401 ||
        custRes.status === 401
      ) {
        setOrderActionFeedback({
          type: 'error',
          message: 'Your staff session expired. Please sign in again with your Manager PIN.',
        });
        onSessionExpired?.();
        return;
      }
      if (ordRes.ok) {
        const ordData = await ordRes.json();
        setOrders(ordData.orders || []);
      } else {
        setOrderActionFeedback({
          type: 'error',
          message: 'Unable to load orders from server. Please refresh.',
        });
      }
      if (setRes.ok) {
        const setData = (await setRes.json()) as ShopSettings;
        setShopDraft((prev) => ({
          ...setData,
          managerPin: prev.managerPin || '',
          uploaderPin: prev.uploaderPin || '',
        }));
      }
      if (appRes.ok) {
        const appData = await appRes.json();
        setSchemeApps(appData.applications || []);
      }
      if (custRes.ok) {
        const custData = (await custRes.json()) as CustomerReportResponse;
        setCustomerReport(custData);
      }
    } catch {
      setOrderActionFeedback({
        type: 'error',
        message: 'Network error loading live orders. Please verify connection.',
      });
    } finally {
      setOrdersLoading(false);
    }
  }, [role, token, onSessionExpired]);

  useEffect(() => {
    void loadManagerData();
  }, [loadManagerData]);

  useEffect(() => {
    if (customerReportNonce > 0) {
      void loadCustomerReport();
    }
  }, [customerReportNonce, loadCustomerReport]);

  // Apply real-time order updates into Manager queue
  useEffect(() => {
    if (role !== 'manager' || !latestOrderEvent) return;
    const { type, order } = latestOrderEvent;
    setOrders((prev) => {
      const existing = prev.find((o) => o.id === order.id);
      if (existing) {
        const incomingTime = new Date(order.updatedAt || 0).getTime();
        const existingTime = new Date(existing.updatedAt || 0).getTime();
        if (incomingTime < existingTime) {
          return prev;
        }
        return prev.map((o) => (o.id === order.id ? order : o));
      }
      return [order, ...prev];
    });
    if (type === 'order:created') {
      setNewOrderAlert(`New order ${order.id} from ${order.customerName} (${formatINR(order.total)})`);
    }
  }, [latestOrderEvent, role]);

  useEffect(() => {
    if (role !== 'manager' || !latestSchemeEvent) return;
    const { type, application } = latestSchemeEvent;
    setSchemeApps((prev) => {
      if (prev.some((a) => a.id === application.id)) {
        return prev.map((a) => (a.id === application.id ? application : a));
      }
      return [application, ...prev];
    });
    if (type === 'scheme_application:created') {
      setNewOrderAlert(
        `New policy ${application.id} registered by ${application.name} (${application.phone})`
      );
    }
  }, [latestSchemeEvent, role]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || null,
    [orders, selectedOrderId]
  );

  useEffect(() => {
    if (selectedOrder) {
      setOrderNoteDraft(selectedOrder.notes || '');
    }
  }, [selectedOrder]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.includes(q)
      );
    });
  }, [orders, orderStatusFilter, orderSearch]);

  const filteredInventory = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (invCategory !== 'all' && p.category !== invCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.purity.toLowerCase().includes(q)
      );
    });
  }, [products, invSearch, invCategory]);

  // Metrics
  const pendingCount = orders.filter((o) => o.status === 'pending').length;
  const activeCount = orders.filter((o) =>
    ['pending', 'confirmed', 'crafting', 'ready'].includes(o.status)
  ).length;
  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.total, 0);
  const lowStockCount = products.filter((p) => p.stock <= 2).length;

  async function updateOrder(orderId: string, patch: { status?: OrderStatus; notes?: string }) {
    const previousOrder = orders.find((o) => o.id === orderId);
    setOrderActionFeedback(null);
    setUpdatingOrderIds((prev) => ({ ...prev, [orderId]: true }));

    // Optimistic update so controlled dropdown immediately reflects selection
    if (previousOrder) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: patch.status ?? o.status,
                notes: patch.notes !== undefined ? patch.notes : o.notes,
                updatedAt: new Date().toISOString(),
              }
            : o
        )
      );
    }

    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(patch),
      });

      if (!res.ok) {
        let errMessage = `Could not update order ${orderId}.`;
        try {
          const errBody = (await res.json()) as { error?: string };
          if (errBody?.error) errMessage = errBody.error;
        } catch {
          // keep default message
        }
        if (previousOrder) {
          setOrders((prev) => prev.map((o) => (o.id === orderId ? previousOrder : o)));
        }
        if (res.status === 401) {
          setOrderActionFeedback({
            type: 'error',
            message: 'Staff session expired. Please sign in again to save order changes.',
          });
          onSessionExpired?.();
        } else {
          setOrderActionFeedback({ type: 'error', message: errMessage });
        }
        return;
      }

      const updated = (await res.json()) as Order;
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      if (patch.status) {
        const label = ORDER_STATUS_META[updated.status]?.label ?? updated.status;
        setOrderActionFeedback({
          type: 'success',
          message: `Order ${updated.id} updated to ${label}.`,
        });
      } else if (patch.notes !== undefined) {
        setOrderActionFeedback({
          type: 'success',
          message: `Tracking note saved for order ${updated.id}.`,
        });
      }
      void loadCustomerReport();
    } catch {
      if (previousOrder) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? previousOrder : o)));
      }
      setOrderActionFeedback({
        type: 'error',
        message: `Network error updating order ${orderId}. Please check connection and try again.`,
      });
    } finally {
      setUpdatingOrderIds((prev) => {
        const next = { ...prev };
        delete next[orderId];
        return next;
      });
    }
  }

  async function adjustProductStock(product: Product, delta: number) {
    setInvFeedback(null);
    const nextStock = Math.max(0, product.stock + delta);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(product.id)}`, {
        method: 'PATCH',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ stock: nextStock }),
      });
      if (res.status === 401) {
        setInvFeedback('Staff session expired. Please sign in again.');
        onSessionExpired?.();
        return;
      }
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        setInvFeedback(errData.error || `Unable to update stock for ${product.name}.`);
      }
    } catch {
      setInvFeedback(`Network error updating stock for ${product.name}.`);
    }
  }

  async function deleteProduct(productId: string) {
    setInvFeedback(null);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(productId)}`, {
        method: 'DELETE',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setInvFeedback('Staff session expired. Please sign in again.');
        onSessionExpired?.();
        return;
      }
      if (res.ok) {
        setConfirmDeleteId(null);
      } else {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        setInvFeedback(errData.error || 'Could not remove product from catalog.');
      }
    } catch {
      setInvFeedback('Network error removing product. Please try again.');
    }
  }

  function formatNowRateLabel() {
    return new Date().toLocaleString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  async function handleSaveRates(e: React.FormEvent) {
    e.preventDefault();
    setRatesStatus(null);
    const trimmedLabel = rateUpdatedLabel.trim();
    const effectiveLabel =
      !trimmedLabel || trimmedLabel === rates.updatedLabel ? formatNowRateLabel() : trimmedLabel;

    try {
      const res = await fetch('/api/rates', {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          k24: Number(rate24),
          k22: Number(rate22),
          k18: Number(rate18),
          updatedLabel: effectiveLabel,
        }),
      });
      if (res.status === 401) {
        setRatesStatus('Staff session expired. Please sign in again.');
        onSessionExpired?.();
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as GoldRates & { liveRates?: LiveGoldRates };
        setRateUpdatedLabel(data.updatedLabel);
        if ('BroadcastChannel' in window) {
          const bc = new BroadcastChannel('ajay_jewellers_sync');
          bc.postMessage({
            type: 'rates:updated',
            payload: {
              rates: {
                k24: data.k24,
                k22: data.k22,
                k18: data.k18,
                updatedLabel: data.updatedLabel,
                updatedAt: data.updatedAt,
              },
              liveRates: data.liveRates,
            },
          });
          bc.close();
        }
        setRatesStatus('Gold rates published live to all customer phones and installed apps.');
      } else {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setRatesStatus(data.error || 'Could not update rates.');
      }
    } catch {
      setRatesStatus('Network error publishing rates. Please try again.');
    }
  }

  async function handleSaveSettingsAndSchemes(e: React.FormEvent) {
    e.preventDefault();
    setSettingsStatus(null);
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };
    try {
      const [setRes, schRes] = await Promise.all([
        fetch('/api/settings', { method: 'PUT', cache: 'no-store', headers, body: JSON.stringify(shopDraft) }),
        fetch('/api/schemes', {
          method: 'PUT',
          cache: 'no-store',
          headers,
          body: JSON.stringify({ schemes: schemesDraft }),
        }),
      ]);

      if (setRes.status === 401 || schRes.status === 401) {
        setSettingsStatus('Staff session expired. Please sign in again.');
        onSessionExpired?.();
        return;
      }

      if (setRes.ok && schRes.ok) {
        setSettingsStatus('Shop details, staff PINs, and Gold Savings plans updated live.');
      } else {
        const errData = !setRes.ok
          ? ((await setRes.json().catch(() => ({}))) as { error?: string })
          : ((await schRes.json().catch(() => ({}))) as { error?: string });
        setSettingsStatus(errData.error || 'Unable to save settings.');
      }
    } catch {
      setSettingsStatus('Network error saving settings. Please try again.');
    }
  }

  async function handleQuickSavePublicUrl(nextUrl: string) {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ ...shopDraft, publicAppUrl: nextUrl }),
    });
    if (res.status === 401) {
      onSessionExpired?.();
      throw new Error('Staff session expired. Please sign in again.');
    }
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Unable to save Public App URL.');
    }
    setShopDraft((prev) => ({ ...prev, publicAppUrl: data.publicAppUrl || '' }));
  }

  async function updateSchemeAppStatus(id: string, status: 'new' | 'contacted' | 'enrolled') {
    const previous = schemeApps.find((a) => a.id === id);
    if (previous) {
      setSchemeApps((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
    }
    try {
      const res = await fetch(`/api/admin/scheme-applications/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        if (previous) {
          setSchemeApps((prev) => prev.map((a) => (a.id === id ? previous : a)));
        }
        if (res.status === 401) {
          onSessionExpired?.();
        }
        return;
      }
      const updated = (await res.json()) as SchemeApplication;
      setSchemeApps((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    } catch {
      if (previous) {
        setSchemeApps((prev) => prev.map((a) => (a.id === id ? previous : a)));
      }
    }
  }

  async function handleSendDailyUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!dailyMessage.trim()) return;
    setDailySending(true);
    setDailySendStatus(null);
    try {
      const res = await fetch('/api/admin/daily-updates', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: dailyTitle.trim(),
          message: dailyMessage.trim(),
          includeRates: dailyIncludeRates,
        }),
      });
      if (res.status === 401) {
        onSessionExpired?.();
        throw new Error('Staff session expired. Please sign in again.');
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send daily update.');
      setDailyMessage('');
      setDailySendStatus(
        `Daily update published live to app users & ${data.notifiedSubscribers ?? 0} subscribed mobile customer(s).`
      );
      void loadCustomerReport();
    } catch (err) {
      setDailySendStatus(err instanceof Error ? err.message : 'Unable to publish daily update.');
    } finally {
      setDailySending(false);
    }
  }

  function fillRateBroadcastTemplate() {
    const r24 = liveRates?.k24_10g ?? rates.k24 * 10;
    const r22 = liveRates?.k22_10g ?? rates.k22 * 10;
    const r18 = liveRates?.k18_10g ?? rates.k18 * 10;
    setDailyTitle(`Today's Gold Rate Update · ${rates.updatedLabel}`);
    setDailyMessage(
      `Namaste from ${settings.shopName}! Today's per 10g gold rates: 24K (999) ${formatINR(r24)}, 22K (916) ${formatINR(r22)}, 18K ${formatINR(r18)}. Visit ${settings.address} or shop 24K gold coins & bridal collections on our app.`
    );
  }

  function csvSafeCell(value: string | number | undefined): string {
    const raw = String(value ?? '');
    const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }

  function handleExportCustomersCsv() {
    if (!customerReport) return;
    const { summary, customers } = customerReport;
    const lines: string[] = [];
    lines.push(
      [
        csvSafeCell('Report'),
        csvSafeCell(`${settings.shopName} — Customer Details & Total App Downloads`),
        csvSafeCell('Generated At'),
        csvSafeCell(new Date().toLocaleString('en-IN')),
      ].join(',')
    );
    lines.push(
      [
        csvSafeCell('Total App Downloads'),
        csvSafeCell(summary.totalDownloads),
        csvSafeCell('Opened as Installed App'),
        csvSafeCell(summary.standaloneInstalls),
        csvSafeCell('Total Customers'),
        csvSafeCell(summary.totalCustomers),
        csvSafeCell('Daily Update Subscribers'),
        csvSafeCell(summary.dailySubscribersCount),
      ].join(',')
    );
    lines.push('');
    lines.push(
      [
        'Customer Name',
        'Mobile No.',
        'Email',
        'Address',
        'Orders Count',
        'Total Spent (INR)',
        'Order IDs',
        'Policy IDs',
        'App Downloaded',
        'Installed Platforms',
        'Shared Location Area',
        'Distance From Shop (km)',
        'Daily Updates',
        'First Registered',
        'Last Active',
      ]
        .map((h) => csvSafeCell(h))
        .join(',')
    );

    for (const c of customers) {
      lines.push(
        [
          c.name,
          `+91 ${c.phone}`,
          c.email || '',
          c.address || '',
          c.ordersCount ?? 0,
          c.totalSpent ?? 0,
          (c.orderIds || []).join(' | '),
          (c.policyIds || []).join(' | '),
          c.isStandaloneLogin ? 'Installed & Logged In' : c.appDownloaded ? 'Downloaded' : 'Web Customer',
          (c.platforms || []).join(' | '),
          c.lastLocation?.areaLabel || '',
          c.lastLocation?.distanceKm ?? '',
          c.subscribedDailyUpdates ? 'Subscribed' : 'Paused',
          c.createdAt,
          c.lastLoginAt,
        ]
          .map((cell) => csvSafeCell(cell))
          .join(',')
      );
    }

    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ajay-jewellers-customers-downloads-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  const navItems: { id: StaffTab; label: string; icon: typeof PackageCheck; managerOnly?: boolean }[] = [
    { id: 'orders', label: 'Live Orders', icon: PackageCheck, managerOnly: true },
    { id: 'inventory', label: 'Inventory', icon: Box, managerOnly: true },
    { id: 'uploader', label: 'Product Uploader', icon: ImagePlus },
    { id: 'rates', label: 'Gold Rates', icon: Coins, managerOnly: true },
    { id: 'customers', label: 'Customers & App', icon: Users, managerOnly: true },
    { id: 'settings', label: 'Schemes & Shop', icon: Settings, managerOnly: true },
  ];

  const visibleTabs = navItems.filter((item) => role === 'manager' || !item.managerOnly);

  return (
    <div className="min-h-screen bg-[#faf6f0] text-[#2b1d1d] flex flex-col lg:flex-row">
      {/* Left Workspace Sidebar */}
      <aside className="lg:w-64 bg-[#832729] text-[#f7efe2] shrink-0 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#5d1a1c]">
        <div>
          <div className="px-6 py-5 border-b border-[#9b3a3c] flex items-center gap-3">
            <img
              src="/assets/aistudio/IMG-20261209-WA0000_7293e612.jpg"
              alt="Ajay Jewellers logo"
              referrerPolicy="no-referrer"
              className="w-10 h-10 object-cover border border-[#eed7a1]/40 shrink-0"
            />
            <div className="min-w-0">
              <p className="font-display text-lg tracking-[0.12em] text-white truncate">
                AJAY JEWELLERS
              </p>
              <p className="text-xs text-[#eed7a1]/85 mt-0.5">
                {role === 'manager' ? 'Manager Operations' : 'Product Uploader Desk'}
              </p>
            </div>
          </div>

          <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            {visibleTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs tracking-wide whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#b88635] text-white font-medium'
                      : 'text-[#f7efe2]/85 hover:bg-[#6a1d1f] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{tab.label}</span>
                  </span>
                  {tab.id === 'orders' && pendingCount > 0 && (
                    <span className="font-mono text-xs tabular-nums bg-white/20 px-1.5 py-0.5">
                      {pendingCount}
                    </span>
                  )}
                  {tab.id === 'customers' && customerReport && (
                    <span className="font-mono text-[11px] tabular-nums bg-white/20 px-1.5 py-0.5">
                      {customerReport.summary.totalCustomers} · {customerReport.summary.totalDownloads}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-[#9b3a3c] flex lg:flex-col gap-2">
          <button
            type="button"
            onClick={onExitToStorefront}
            className="flex-1 py-2.5 px-3 bg-[#6a1d1f] hover:bg-[#5d1a1c] text-white text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>View Storefront</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="py-2.5 px-3 border border-[#9b3a3c] hover:bg-[#6a1d1f] text-[#eed7a1] text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-[#e8dfd3] px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm text-[#6d5c5a]">
            <span>Staff Portal</span>
            <span aria-hidden="true"> / </span>
            <span className="font-medium text-[#2b1d1d]">
              {visibleTabs.find((t) => t.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {role === 'manager' && (
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setActiveTab('uploader');
                }}
                className="px-3.5 py-2 bg-[#832729] hover:bg-[#5d1a1c] text-white text-xs uppercase tracking-widest flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Upload Piece
              </button>
            )}
          </div>
        </header>

        {newOrderAlert && (
          <div className="bg-[#f7efe2] border-b border-[#dcc7a1] px-6 py-2.5 flex items-center justify-between gap-4 text-xs text-[#832729]">
            <span className="flex items-center gap-2 font-medium">
              <Bell className="w-4 h-4 shrink-0" />
              {newOrderAlert}
            </span>
            <button
              type="button"
              onClick={() => setNewOrderAlert(null)}
              className="underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="p-6 max-w-7xl w-full mx-auto space-y-6">
          {/* MANAGER: LIVE ORDERS */}
          {activeTab === 'orders' && role === 'manager' && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#e8dfd3] p-4">
                  <p className="text-xs text-[#6d5c5a]">Total Orders</p>
                  <p className="font-display text-2xl text-[#2b1d1d] tabular-nums mt-1">
                    {orders.length}
                  </p>
                </div>
                <div className="bg-white border border-[#e8dfd3] p-4">
                  <p className="text-xs text-[#6d5c5a]">Pending / Active</p>
                  <p className="font-display text-2xl text-[#832729] tabular-nums mt-1">
                    {activeCount}
                  </p>
                </div>
                <div className="bg-white border border-[#e8dfd3] p-4">
                  <p className="text-xs text-[#6d5c5a]">Order Value (Active+Done)</p>
                  <p className="font-display text-2xl text-[#956a25] tabular-nums mt-1">
                    {formatINR(totalRevenue)}
                  </p>
                </div>
                <div className="bg-white border border-[#e8dfd3] p-4">
                  <p className="text-xs text-[#6d5c5a]">Low Stock Alerts</p>
                  <p className="font-display text-2xl text-[#2b1d1d] tabular-nums mt-1">
                    {lowStockCount}
                  </p>
                </div>
              </div>

              {customerReport && (
                <div className="bg-white border border-[#dcc7a1] px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-6 text-xs">
                    <div>
                      <span className="text-[#6d5c5a]">Total Customers:</span>{' '}
                      <strong className="font-display text-base text-[#2b1d1d] tabular-nums ml-1">
                        {customerReport.summary.totalCustomers}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#6d5c5a]">Total App Downloads:</span>{' '}
                      <strong className="font-display text-base text-[#832729] tabular-nums ml-1">
                        {customerReport.summary.totalDownloads}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#6d5c5a]">Installed App Logins:</span>{' '}
                      <strong className="font-display text-base text-[#956a25] tabular-nums ml-1">
                        {customerReport.summary.appLoggedInCustomers}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#6d5c5a]">Daily Subscribers:</span>{' '}
                      <strong className="font-display text-base text-emerald-800 tabular-nums ml-1">
                        {customerReport.summary.dailySubscribersCount}
                      </strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('customers')}
                    className="px-3.5 py-2 border border-[#832729] text-xs uppercase tracking-widest text-[#832729] hover:bg-[#832729] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Customer Details &amp; Downloads →
                  </button>
                </div>
              )}

              <div className="bg-white border border-[#e8dfd3] p-5 space-y-4">
                <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      ['all', 'pending', 'confirmed', 'crafting', 'ready', 'completed', 'cancelled'] as const
                    ).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setOrderStatusFilter(st)}
                        className={`px-3 py-1.5 text-xs border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          orderStatusFilter === st
                            ? 'bg-[#832729] text-white border-[#832729]'
                            : 'bg-[#faf6f0] text-[#2b1d1d] border-[#e8dfd3]'
                        }`}
                      >
                        {st === 'all' ? 'All Orders' : ORDER_STATUS_META[st].label}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full md:w-64">
                    <Search className="w-4 h-4 text-[#6d5c5a] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Order ID, name, or phone"
                      className="w-full pl-9 pr-3 py-2 bg-[#faf6f0] border border-[#e8dfd3] text-sm focus:outline-none focus:border-[#b88635]"
                    />
                  </div>
                </div>

                {orderActionFeedback && (
                  <div
                    className={`px-4 py-2.5 border text-xs flex items-center justify-between gap-3 ${
                      orderActionFeedback.type === 'error'
                        ? 'bg-rose-50 border-rose-200 text-rose-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    <span>{orderActionFeedback.message}</span>
                    <button
                      type="button"
                      onClick={() => setOrderActionFeedback(null)}
                      className="underline cursor-pointer shrink-0"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                {ordersLoading ? (
                  <div className="py-10 text-center text-sm text-[#6d5c5a]">
                    Loading live customer orders...
                  </div>
                ) : filteredOrders.length === 0 ? (
                  <div className="py-12 text-center text-sm text-[#6d5c5a]">
                    No orders match the current filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#e8dfd3] text-xs text-[#6d5c5a]">
                          <th className="py-3 pr-4 font-medium">Order ID</th>
                          <th className="py-3 pr-4 font-medium">Customer</th>
                          <th className="py-3 pr-4 font-medium">Items</th>
                          <th className="py-3 pr-4 font-medium">Fulfillment</th>
                          <th className="py-3 pr-4 font-medium text-right">Total</th>
                          <th className="py-3 pr-4 font-medium">Live Status</th>
                          <th className="py-3 font-medium text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e8dfd3]/70">
                        {filteredOrders.map((order) => {
                          const meta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.pending;
                          const isSelected = selectedOrderId === order.id;
                          const isUpdating = Boolean(updatingOrderIds[order.id]);
                          return (
                            <tr
                              key={order.id}
                              className={`hover:bg-[#faf6f0]/70 transition-colors ${
                                isSelected ? 'bg-[#faf6f0]' : ''
                              }`}
                            >
                              <td className="py-3.5 pr-4 font-mono text-xs font-medium text-[#832729] whitespace-nowrap">
                                {order.id}
                                <span className="block font-sans text-[#6d5c5a] font-normal mt-0.5">
                                  {formatDateTime(order.createdAt)}
                                </span>
                              </td>
                              <td className="py-3.5 pr-4">
                                <p className="font-medium text-[#2b1d1d]">{order.customerName}</p>
                                <p className="text-xs text-[#6d5c5a] tabular-nums">
                                  {order.customerPhone}
                                </p>
                              </td>
                              <td className="py-3.5 pr-4 max-w-xs">
                                <p className="truncate text-[#2b1d1d]">
                                  {order.items
                                    .map((i) => `${i.name} × ${i.quantity}`)
                                    .join(', ')}
                                </p>
                              </td>
                              <td className="py-3.5 pr-4 text-xs text-[#6d5c5a] whitespace-nowrap">
                                {order.fulfillmentType === 'pickup' ? 'Store Pickup' : 'Delivery'}
                              </td>
                              <td className="py-3.5 pr-4 text-right font-semibold tabular-nums text-[#2b1d1d] whitespace-nowrap">
                                {formatINR(order.total)}
                              </td>
                              <td className="py-3.5 pr-4">
                                <div className="flex items-center gap-2">
                                  <select
                                    aria-label={`Order status for ${order.id}`}
                                    disabled={isUpdating}
                                    value={order.status}
                                    onChange={(e) =>
                                      void updateOrder(order.id, {
                                        status: e.target.value as OrderStatus,
                                      })
                                    }
                                    className={`px-2.5 py-1.5 text-xs font-medium border cursor-pointer disabled:opacity-60 ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                                  >
                                    <option value="pending">Order Placed</option>
                                    <option value="confirmed">Confirmed</option>
                                    <option value="crafting">Crafting & Hallmark</option>
                                    <option value="ready">Ready for Pickup / Dispatch</option>
                                    <option value="completed">Completed</option>
                                    <option value="cancelled">Cancelled</option>
                                  </select>
                                  {isUpdating && (
                                    <span className="text-[11px] text-[#6d5c5a] whitespace-nowrap">
                                      Saving...
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3.5 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedOrderId(isSelected ? null : order.id)
                                  }
                                  className="px-3 py-1.5 border border-[#e8dfd3] hover:border-[#b88635] text-xs text-[#832729] cursor-pointer"
                                >
                                  {isSelected ? 'Close' : 'Details'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {selectedOrder && (
                <div className="bg-white border border-[#e8dfd3] p-6 grid md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <h3 className="font-display text-xl text-[#832729]">
                      Order {selectedOrder.id} Breakdown
                    </h3>
                    <p className="text-xs text-[#6d5c5a]">
                      {selectedOrder.customerName} · {selectedOrder.customerPhone}
                      {selectedOrder.customerEmail ? ` · ${selectedOrder.customerEmail}` : ''}
                    </p>
                    <p className="text-sm text-[#2b1d1d] bg-[#faf6f0] border border-[#e8dfd3] p-3">
                      <span className="text-xs text-[#6d5c5a] block mb-0.5">
                        {selectedOrder.fulfillmentType === 'pickup'
                          ? 'Pickup Location'
                          : 'Delivery Address'}
                      </span>
                      {selectedOrder.address}
                    </p>
                    <div className="divide-y divide-[#e8dfd3] text-sm">
                      {selectedOrder.items.map((item) => (
                        <div key={item.productId} className="py-2 flex justify-between">
                          <span>
                            {item.name} ({item.purity} · {item.weightGrams}g) × {item.quantity}
                          </span>
                          <span className="tabular-nums font-medium">
                            {formatINR(item.price * item.quantity)}
                          </span>
                        </div>
                      ))}
                      <div className="py-2 flex justify-between text-[#6d5c5a]">
                        <span>GST (3%)</span>
                        <span className="tabular-nums">{formatINR(selectedOrder.gstAmount)}</span>
                      </div>
                      <div className="py-2 flex justify-between font-semibold text-[#832729]">
                        <span>Grand Total</span>
                        <span className="tabular-nums">{formatINR(selectedOrder.total)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h4 className="font-display text-lg text-[#2b1d1d]">
                      Customer Tracking Note
                    </h4>
                    <p className="text-xs text-[#6d5c5a]">
                      Visible to the customer in the Live Order Tracker.
                    </p>
                    <textarea
                      rows={3}
                      value={orderNoteDraft}
                      onChange={(e) => setOrderNoteDraft(e.target.value)}
                      placeholder="Add hallmark note, courier tracking info, or pickup readiness time..."
                      className="w-full p-3 bg-[#faf6f0] border border-[#e8dfd3] text-sm focus:outline-none focus:border-[#b88635]"
                    />
                    <button
                      type="button"
                      onClick={() => void updateOrder(selectedOrder.id, { notes: orderNoteDraft })}
                      className="px-5 py-2.5 bg-[#832729] hover:bg-[#5d1a1c] text-white text-xs uppercase tracking-widest cursor-pointer"
                    >
                      Save Tracking Note
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* MANAGER: INVENTORY */}
          {activeTab === 'inventory' && role === 'manager' && (
            <div className="bg-white border border-[#e8dfd3] p-6 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl text-[#832729]">Product Inventory</h2>
                  <p className="text-xs text-[#6d5c5a] mt-0.5">
                    Real-time showroom stock synced automatically with customer purchases
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={invCategory}
                    onChange={(e) => setInvCategory(e.target.value)}
                    className="px-3 py-2 bg-[#faf6f0] border border-[#e8dfd3] text-xs"
                  >
                    <option value="all">All Categories</option>
                    <option value="gold">Gold</option>
                    <option value="diamond">Diamond</option>
                    <option value="silver">Silver</option>
                    <option value="bridal">Bridal</option>
                  </select>
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#6d5c5a] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={invSearch}
                      onChange={(e) => setInvSearch(e.target.value)}
                      placeholder="Search SKU or name"
                      className="pl-9 pr-3 py-2 bg-[#faf6f0] border border-[#e8dfd3] text-sm focus:outline-none focus:border-[#b88635]"
                    />
                  </div>
                </div>
              </div>

              {invFeedback && (
                <div className="px-4 py-2.5 text-xs border bg-rose-50 border-rose-200 text-rose-800 flex items-center justify-between gap-3">
                  <span>{invFeedback}</span>
                  <button
                    type="button"
                    onClick={() => setInvFeedback(null)}
                    className="underline cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#e8dfd3] text-xs text-[#6d5c5a]">
                      <th className="py-3 pr-4 font-medium">Piece</th>
                      <th className="py-3 pr-4 font-medium">SKU</th>
                      <th className="py-3 pr-4 font-medium">Purity / Weight</th>
                      <th className="py-3 pr-4 font-medium text-right">Price</th>
                      <th className="py-3 pr-4 font-medium text-center">Stock</th>
                      <th className="py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e8dfd3]/70">
                    {filteredInventory.map((prod) => (
                      <tr key={prod.id} className="hover:bg-[#faf6f0]/60">
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-10 border border-[#e8dfd3] overflow-hidden shrink-0">
                              <JewelleryMedia
                                src={prod.imageUrl}
                                alt={prod.name}
                                category={prod.category}
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-[#2b1d1d] truncate">{prod.name}</p>
                              <p className="text-xs text-[#6d5c5a] capitalize">{prod.category}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-[#6d5c5a] whitespace-nowrap">
                          {prod.sku}
                        </td>
                        <td className="py-3 pr-4 text-xs text-[#2b1d1d] tabular-nums whitespace-nowrap">
                          {prod.purity} · {prod.weightGrams}g
                        </td>
                        <td className="py-3 pr-4 text-right font-semibold text-[#956a25] tabular-nums whitespace-nowrap">
                          {formatINR(prod.price)}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => void adjustProductStock(prod, -1)}
                              className="w-7 h-7 border border-[#e8dfd3] bg-[#faf6f0] hover:bg-white text-xs cursor-pointer"
                              aria-label={`Decrease stock for ${prod.name}`}
                            >
                              -
                            </button>
                            <span
                              className={`w-8 text-center font-mono text-xs tabular-nums ${
                                prod.stock <= 2 ? 'text-rose-700 font-semibold' : ''
                              }`}
                            >
                              {prod.stock}
                            </span>
                            <button
                              type="button"
                              onClick={() => void adjustProductStock(prod, 1)}
                              className="w-7 h-7 border border-[#e8dfd3] bg-[#faf6f0] hover:bg-white text-xs cursor-pointer"
                              aria-label={`Increase stock for ${prod.name}`}
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProduct(prod);
                                setActiveTab('uploader');
                              }}
                              className="px-3 py-1.5 border border-[#e8dfd3] hover:border-[#b88635] text-xs text-[#832729] cursor-pointer"
                            >
                              Edit
                            </button>
                            {confirmDeleteId === prod.id ? (
                              <button
                                type="button"
                                onClick={() => void deleteProduct(prod.id)}
                                className="px-3 py-1.5 bg-rose-700 text-white text-xs cursor-pointer"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(prod.id)}
                                className="p-1.5 border border-[#e8dfd3] text-[#6d5c5a] hover:text-rose-700 cursor-pointer"
                                aria-label={`Delete ${prod.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* UPLOADER VIEW (Shared by Uploader & Manager) */}
          {activeTab === 'uploader' && (
            <UploaderView
              token={token}
              products={products}
              editingProduct={editingProduct}
              onClearEdit={() => setEditingProduct(null)}
              onSelectForEdit={(prod) => setEditingProduct(prod)}
              onSessionExpired={onSessionExpired}
            />
          )}

          {/* MANAGER: GOLD RATES */}
          {activeTab === 'rates' && role === 'manager' && (
            <form
              onSubmit={handleSaveRates}
              className="bg-white border border-[#e8dfd3] p-6 max-w-2xl space-y-5"
            >
              <div>
                <h2 className="font-display text-2xl text-[#832729]">
                  Today&apos;s Gold Rate (per gram)
                </h2>
                <p className="text-xs text-[#6d5c5a] mt-0.5">
                  Updates immediately across the website, price calculator, and every customer&apos;s
                  downloaded phone app
                </p>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <label className="block text-xs text-[#6d5c5a] space-y-1">
                  <span>24K (999) ₹ / gram</span>
                  <input
                    type="number"
                    required
                    value={rate24}
                    onChange={(e) => setRate24(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm tabular-nums text-[#2b1d1d]"
                  />
                  <span className="block text-[11px] text-[#832729] tabular-nums">
                    = {formatINR((Number(rate24) || 0) * 10)} / 10g
                  </span>
                </label>
                <label className="block text-xs text-[#6d5c5a] space-y-1">
                  <span>22K (916) ₹ / gram</span>
                  <input
                    type="number"
                    required
                    value={rate22}
                    onChange={(e) => setRate22(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm tabular-nums text-[#2b1d1d]"
                  />
                  <span className="block text-[11px] text-[#832729] tabular-nums">
                    = {formatINR((Number(rate22) || 0) * 10)} / 10g
                  </span>
                </label>
                <label className="block text-xs text-[#6d5c5a] space-y-1">
                  <span>18K (750) ₹ / gram</span>
                  <input
                    type="number"
                    required
                    value={rate18}
                    onChange={(e) => setRate18(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm tabular-nums text-[#2b1d1d]"
                  />
                  <span className="block text-[11px] text-[#832729] tabular-nums">
                    = {formatINR((Number(rate18) || 0) * 10)} / 10g
                  </span>
                </label>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="rate-updated-label" className="text-xs text-[#6d5c5a]">
                    Date Label Displayed on Storefront
                  </label>
                  <button
                    type="button"
                    onClick={() => setRateUpdatedLabel(formatNowRateLabel())}
                    className="text-xs text-[#832729] underline underline-offset-4 hover:text-[#b88635] cursor-pointer"
                  >
                    Use Current Date &amp; Time
                  </button>
                </div>
                <input
                  id="rate-updated-label"
                  type="text"
                  required
                  value={rateUpdatedLabel}
                  onChange={(e) => setRateUpdatedLabel(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d]"
                />
              </div>

              {liveRates && (
                <div className="bg-[#faf6f0] border border-[#dcc7a1] px-4 py-3 text-xs space-y-1">
                  <p className="font-medium text-[#832729]">
                    Live Customer Display — Per 10 Grams (Fluctuating within ±₹450)
                  </p>
                  <p className="text-[#2b1d1d] tabular-nums">
                    24K: <strong>{formatINR(liveRates.k24_10g ?? liveRates.k24 * 10)}</strong> · 22K:{' '}
                    <strong>{formatINR(liveRates.k22_10g ?? liveRates.k22 * 10)}</strong> · 18K:{' '}
                    <strong>{formatINR(liveRates.k18_10g ?? liveRates.k18 * 10)}</strong>
                  </p>
                </div>
              )}

              {ratesStatus && (
                <p className="text-xs text-[#832729] bg-[#f7efe2] border border-[#dcc7a1] px-3 py-2">
                  {ratesStatus}
                </p>
              )}

              <button
                type="submit"
                className="px-6 py-3 bg-[#832729] hover:bg-[#5d1a1c] text-white text-xs uppercase tracking-widest cursor-pointer"
              >
                Publish Gold Rates
              </button>
            </form>
          )}

          {/* MANAGER: CUSTOMERS, APP DOWNLOADS & DAILY UPDATES */}
          {activeTab === 'customers' && role === 'manager' && (() => {
            const summary = customerReport?.summary ?? {
              totalDownloads: 0,
              standaloneInstalls: 0,
              downloadsToday: 0,
              platformBreakdown: {},
              totalCustomers: 0,
              appLoggedInCustomers: 0,
              locationSharedCount: 0,
              dailySubscribersCount: 0,
              totalLocationLogs: 0,
            };
            const q = customerSearch.trim().toLowerCase();
            const customersList = (customerReport?.customers ?? []).filter((c) => {
              if (!q) return true;
              return (
                c.name.toLowerCase().includes(q) ||
                c.phone.includes(q) ||
                (c.email || '').toLowerCase().includes(q) ||
                (c.address || '').toLowerCase().includes(q) ||
                (c.lastLocation?.areaLabel || '').toLowerCase().includes(q) ||
                (c.orderIds || []).some((id) => id.toLowerCase().includes(q)) ||
                (c.policyIds || []).some((id) => id.toLowerCase().includes(q))
              );
            });
            const installsList = (customerReport?.appInstalls ?? []).filter((i) => {
              if (!q) return true;
              return (
                i.platform.toLowerCase().includes(q) ||
                (i.customerPhone || '').includes(q) ||
                (i.customerName || '').toLowerCase().includes(q) ||
                (i.lastLocationLabel || '').toLowerCase().includes(q)
              );
            });
            const locationsList = (customerReport?.visitorLocations ?? []).filter((v) => {
              if (!q) return true;
              return (
                v.areaLabel.toLowerCase().includes(q) ||
                (v.customerPhone || '').includes(q)
              );
            });
            const updatesList = customerReport?.dailyUpdates ?? [];
            const latestUpdate = updatesList[0];
            const platformEntries = Object.entries(summary.platformBreakdown ?? {});
            const selectedCustomer: CustomerProfile | null =
              (customerReport?.customers ?? []).find((c) => c.phone === selectedCustomerPhone) ??
              null;

            return (
              <div className="space-y-6">
                {/* Report Header & Export */}
                <div className="bg-white border border-[#e8dfd3] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl text-[#832729]">
                      Customer Directory &amp; Total App Downloads
                    </h2>
                    <p className="text-xs text-[#6d5c5a] mt-0.5">
                      Complete customer profiles across mobile logins, online orders, savings policies,
                      GPS check-ins, and installed apps
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void loadCustomerReport()}
                      className="px-3.5 py-2 border border-[#e8dfd3] bg-[#faf6f0] hover:border-[#b88635] text-xs uppercase tracking-widest text-[#2b1d1d] cursor-pointer"
                    >
                      Refresh
                    </button>
                    <button
                      type="button"
                      onClick={handleExportCustomersCsv}
                      disabled={!customerReport}
                      className="px-4 py-2 bg-[#832729] hover:bg-[#5d1a1c] disabled:opacity-50 text-white text-xs uppercase tracking-widest inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export CSV</span>
                    </button>
                  </div>
                </div>

                {/* Summary KPIs */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                  <div className="bg-white border border-[#dcc7a1] p-4">
                    <p className="text-xs text-[#6d5c5a]">Total App Downloads</p>
                    <p className="font-display text-3xl text-[#832729] tabular-nums mt-1">
                      {summary.totalDownloads}
                    </p>
                    <p className="text-[11px] text-[#6d5c5a] tabular-nums mt-0.5">
                      {summary.downloadsToday ?? 0} today · {summary.standaloneInstalls} app launches
                    </p>
                  </div>
                  <div className="bg-white border border-[#e8dfd3] p-4">
                    <p className="text-xs text-[#6d5c5a]">Total Customers</p>
                    <p className="font-display text-3xl text-[#2b1d1d] tabular-nums mt-1">
                      {summary.totalCustomers}
                    </p>
                    <p className="text-[11px] text-[#6d5c5a]">Logins, orders &amp; policies</p>
                  </div>
                  <div className="bg-white border border-[#e8dfd3] p-4">
                    <p className="text-xs text-[#6d5c5a]">App Logged-In Users</p>
                    <p className="font-display text-3xl text-[#956a25] tabular-nums mt-1">
                      {summary.appLoggedInCustomers}
                    </p>
                    <p className="text-[11px] text-[#6d5c5a]">Installed + signed in</p>
                  </div>
                  <div className="bg-white border border-[#e8dfd3] p-4">
                    <p className="text-xs text-[#6d5c5a]">Locations Shared</p>
                    <p className="font-display text-3xl text-[#2b1d1d] tabular-nums mt-1">
                      {summary.locationSharedCount}
                    </p>
                    <p className="text-[11px] text-[#6d5c5a] tabular-nums mt-0.5">
                      {summary.totalLocationLogs} total GPS pings
                    </p>
                  </div>
                  <div className="bg-white border border-[#e8dfd3] p-4 col-span-2 lg:col-span-1">
                    <p className="text-xs text-[#6d5c5a]">Daily Subscribers</p>
                    <p className="font-display text-3xl text-emerald-800 tabular-nums mt-1">
                      {summary.dailySubscribersCount}
                    </p>
                    <p className="text-[11px] text-[#6d5c5a]">Receiving daily rates</p>
                  </div>
                </div>

                {/* Total App Downloads Platform Breakdown */}
                <div className="bg-white border border-[#e8dfd3] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-[#faf6f0] border border-[#e8dfd3] flex items-center justify-center shrink-0">
                      <Smartphone className="w-5 h-5 text-[#832729]" />
                    </div>
                    <div>
                      <h3 className="font-display text-lg text-[#2b1d1d]">
                        App Downloads by Device Platform
                      </h3>
                      <p className="text-xs text-[#6d5c5a]">
                        Live count of unique mobile &amp; desktop devices that installed Ajay Jewellers
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {platformEntries.length === 0 ? (
                      <span className="text-xs text-[#6d5c5a] bg-[#faf6f0] border border-[#e8dfd3] px-3 py-2">
                        No app downloads recorded yet — share the QR code or Install App button
                      </span>
                    ) : (
                      platformEntries.map(([plat, count]) => (
                        <div
                          key={plat}
                          className="bg-[#faf6f0] border border-[#dcc7a1] px-3.5 py-2 text-xs flex items-center gap-2"
                        >
                          <span className="text-[#6d5c5a]">{plat}</span>
                          <strong className="font-display text-base text-[#832729] tabular-nums">
                            {count}
                          </strong>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Daily Update Message Broadcaster */}
                <form
                  onSubmit={handleSendDailyUpdate}
                  className="bg-white border border-[#e8dfd3] p-6 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-2xl text-[#832729]">
                        Send Daily Update Message to Customers
                      </h2>
                      <p className="text-xs text-[#6d5c5a] mt-0.5">
                        Broadcasts live to every logged-in customer app inbox, website alerts, and
                        SMS subscribers
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={fillRateBroadcastTemplate}
                      className="px-3.5 py-2 border border-[#dcc7a1] bg-[#faf6f0] hover:border-[#832729] text-xs text-[#832729] uppercase tracking-widest cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Fill Today&apos;s 10g Gold Rates
                    </button>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <label className="block text-xs text-[#6d5c5a] space-y-1">
                      <span>Headline / Subject</span>
                      <input
                        type="text"
                        required
                        value={dailyTitle}
                        onChange={(e) => setDailyTitle(e.target.value)}
                        className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d]"
                      />
                    </label>
                    <label className="flex items-center gap-2.5 pt-5 text-xs text-[#2b1d1d] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={dailyIncludeRates}
                        onChange={(e) => setDailyIncludeRates(e.target.checked)}
                        className="accent-[#832729]"
                      />
                      <span>Attach live 24K / 22K / 18K (10g) gold rate cards</span>
                    </label>
                  </div>

                  <label className="block text-xs text-[#6d5c5a] space-y-1">
                    <span>Daily Customer Message *</span>
                    <textarea
                      rows={3}
                      required
                      value={dailyMessage}
                      onChange={(e) => setDailyMessage(e.target.value)}
                      placeholder="Write today's gold rate update, festival offer, or bridal showroom announcement..."
                      className="w-full p-3 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d]"
                    />
                  </label>

                  {dailySendStatus && (
                    <p className="text-xs text-[#832729] bg-[#f7efe2] border border-[#dcc7a1] px-3 py-2">
                      {dailySendStatus}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={dailySending}
                    className="px-6 py-3 bg-[#832729] hover:bg-[#5d1a1c] disabled:opacity-50 text-white text-xs uppercase tracking-widest inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{dailySending ? 'Sending Daily Update...' : 'Publish Daily Update'}</span>
                  </button>
                </form>

                {/* Detailed Report Tables */}
                <div className="bg-white border border-[#e8dfd3] p-5 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'customers', label: `Customer Details (${customersList.length})` },
                          { id: 'downloads', label: `App Downloads (${installsList.length})` },
                          { id: 'locations', label: `GPS Locations (${locationsList.length})` },
                          { id: 'updates', label: `Sent Updates (${updatesList.length})` },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setCustomerView(tab.id)}
                          className={`px-3 py-1.5 text-xs border whitespace-nowrap shrink-0 cursor-pointer ${
                            customerView === tab.id
                              ? 'bg-[#832729] text-white border-[#832729]'
                              : 'bg-[#faf6f0] text-[#2b1d1d] border-[#e8dfd3]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative w-full md:w-72">
                      <Search className="w-4 h-4 text-[#6d5c5a] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={customerSearch}
                        onChange={(e) => setCustomerSearch(e.target.value)}
                        placeholder="Search name, mobile, area, order..."
                        className="w-full pl-9 pr-3 py-2 bg-[#faf6f0] border border-[#e8dfd3] text-sm"
                      />
                    </div>
                  </div>

                  {customerView === 'customers' && (
                    <div className="space-y-4">
                      <div className="overflow-x-auto">
                        {customersList.length === 0 ? (
                          <p className="py-10 text-center text-sm text-[#6d5c5a]">
                            No customer records match your search yet.
                          </p>
                        ) : (
                          <table className="w-full text-left border-collapse text-sm">
                            <thead>
                              <tr className="border-b border-[#e8dfd3] text-xs text-[#6d5c5a]">
                                <th className="py-3 pr-4 font-medium">Customer</th>
                                <th className="py-3 pr-4 font-medium">Mobile No.</th>
                                <th className="py-3 pr-4 font-medium">Orders &amp; Policies</th>
                                <th className="py-3 pr-4 font-medium">App Status</th>
                                <th className="py-3 pr-4 font-medium">Address / GPS Location</th>
                                <th className="py-3 pr-4 font-medium">Daily Updates</th>
                                <th className="py-3 font-medium text-right">Details &amp; Contact</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#e8dfd3]/70">
                              {customersList.map((cust) => {
                                const isSelected = selectedCustomerPhone === cust.phone;
                                const waMsg = latestUpdate
                                  ? `Namaste ${cust.name}, ${settings.shopName}: ${latestUpdate.title} — ${latestUpdate.message}`
                                  : `Namaste ${cust.name} from ${settings.shopName}, Araria!`;
                                const waHref = `https://wa.me/91${cust.phone}?text=${encodeURIComponent(
                                  waMsg
                                )}`;
                                return (
                                  <tr
                                    key={cust.id}
                                    className={`hover:bg-[#faf6f0]/70 ${
                                      isSelected ? 'bg-[#faf6f0]' : ''
                                    }`}
                                  >
                                    <td className="py-3 pr-4">
                                      <p className="font-medium text-[#2b1d1d]">{cust.name}</p>
                                      {cust.email && (
                                        <p className="text-[11px] text-[#6d5c5a] truncate max-w-[180px]">
                                          {cust.email}
                                        </p>
                                      )}
                                    </td>
                                    <td className="py-3 pr-4 font-mono text-xs tabular-nums text-[#832729] whitespace-nowrap">
                                      +91 {cust.phone}
                                    </td>
                                    <td className="py-3 pr-4 text-xs">
                                      {(cust.ordersCount ?? 0) > 0 ? (
                                        <p className="font-medium text-[#2b1d1d] tabular-nums">
                                          {cust.ordersCount} order
                                          {(cust.ordersCount ?? 0) > 1 ? 's' : ''} ·{' '}
                                          <span className="text-[#956a25]">
                                            {formatINR(cust.totalSpent ?? 0)}
                                          </span>
                                        </p>
                                      ) : (
                                        <p className="text-[#6d5c5a]">0 orders</p>
                                      )}
                                      {(cust.policyIds?.length ?? 0) > 0 && (
                                        <p className="text-[11px] font-mono text-[#832729]">
                                          {cust.policyIds?.join(', ')}
                                        </p>
                                      )}
                                    </td>
                                    <td className="py-3 pr-4 text-xs">
                                      {cust.isStandaloneLogin ? (
                                        <span className="inline-block px-2 py-1 bg-[#f7efe2] border border-[#dcc7a1] text-[#832729] font-medium">
                                          App Logged-In
                                        </span>
                                      ) : cust.appDownloaded ? (
                                        <span className="inline-block px-2 py-1 bg-[#faf6f0] border border-[#e8dfd3] text-[#2b1d1d]">
                                          App Downloaded
                                        </span>
                                      ) : (
                                        <span className="text-[#6d5c5a]">Website Customer</span>
                                      )}
                                      {(cust.platforms?.length ?? 0) > 0 && (
                                        <p className="text-[11px] text-[#6d5c5a] mt-0.5">
                                          {cust.platforms?.join(', ')}
                                        </p>
                                      )}
                                    </td>
                                    <td className="py-3 pr-4 text-xs max-w-xs">
                                      {cust.lastLocation ? (
                                        <div className="space-y-0.5">
                                          <p className="text-[#2b1d1d] truncate">
                                            {cust.lastLocation.areaLabel}
                                          </p>
                                          <a
                                            href={`https://www.google.com/maps/search/?api=1&query=${cust.lastLocation.lat},${cust.lastLocation.lng}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 text-[11px] text-[#832729] underline"
                                          >
                                            <MapPin className="w-3 h-3" />
                                            <span>
                                              Map Pin
                                              {cust.lastLocation.distanceKm !== undefined
                                                ? ` · ${cust.lastLocation.distanceKm} km`
                                                : ''}
                                            </span>
                                          </a>
                                        </div>
                                      ) : cust.address ? (
                                        <p className="text-[#2b1d1d] truncate">{cust.address}</p>
                                      ) : (
                                        <span className="text-[#6d5c5a]">Not shared</span>
                                      )}
                                    </td>
                                    <td className="py-3 pr-4 text-xs whitespace-nowrap">
                                      {cust.subscribedDailyUpdates ? (
                                        <span className="text-emerald-800 font-medium">Subscribed</span>
                                      ) : (
                                        <span className="text-[#6d5c5a]">Paused</span>
                                      )}
                                      <span className="block text-[11px] text-[#6d5c5a]">
                                        {formatDateTime(cust.lastLoginAt)}
                                      </span>
                                    </td>
                                    <td className="py-3 text-right whitespace-nowrap">
                                      <div className="inline-flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setSelectedCustomerPhone(isSelected ? null : cust.phone)
                                          }
                                          className={`px-2.5 py-1.5 border text-xs cursor-pointer ${
                                            isSelected
                                              ? 'bg-[#832729] text-white border-[#832729]'
                                              : 'border-[#e8dfd3] text-[#2b1d1d] hover:border-[#b88635]'
                                          }`}
                                        >
                                          {isSelected ? 'Close' : 'Details'}
                                        </button>
                                        <a
                                          href={waHref}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="px-2.5 py-1.5 border border-[#832729] text-xs text-[#832729] hover:bg-[#832729] hover:text-white transition-colors"
                                        >
                                          WhatsApp
                                        </a>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        )}
                      </div>

                      {selectedCustomer && (() => {
                        const custOrders = orders.filter(
                          (o) =>
                            o.customerPhone.replace(/\D/g, '').slice(-10) === selectedCustomer.phone
                        );
                        const custPolicies = schemeApps.filter(
                          (a) => a.phone.replace(/\D/g, '').slice(-10) === selectedCustomer.phone
                        );
                        return (
                          <div className="bg-[#faf6f0] border border-[#dcc7a1] p-5 space-y-4">
                            <div className="flex items-start justify-between gap-4 border-b border-[#e8dfd3] pb-3">
                              <div>
                                <p className="text-[11px] uppercase tracking-widest text-[#956a25]">
                                  Full Customer Record
                                </p>
                                <h3 className="font-display text-2xl text-[#832729]">
                                  {selectedCustomer.name}
                                </h3>
                                <p className="text-xs font-mono text-[#2b1d1d] mt-0.5">
                                  +91 {selectedCustomer.phone}
                                  {selectedCustomer.email ? ` · ${selectedCustomer.email}` : ''}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setSelectedCustomerPhone(null)}
                                className="p-1.5 border border-[#e8dfd3] bg-white text-[#6d5c5a] hover:text-[#2b1d1d] cursor-pointer"
                                aria-label="Close customer details"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="grid sm:grid-cols-3 gap-4 text-xs">
                              <div className="bg-white border border-[#e8dfd3] p-3.5 space-y-1">
                                <p className="text-[#6d5c5a] uppercase tracking-wider text-[11px]">
                                  Contact &amp; Address
                                </p>
                                <p className="text-[#2b1d1d]">
                                  <strong>Address:</strong>{' '}
                                  {selectedCustomer.address || 'Not provided'}
                                </p>
                                <p className="text-[#2b1d1d]">
                                  <strong>First Seen:</strong>{' '}
                                  {formatDateTime(selectedCustomer.createdAt)}
                                </p>
                                <p className="text-[#2b1d1d]">
                                  <strong>Last Active:</strong>{' '}
                                  {formatDateTime(selectedCustomer.lastLoginAt)}
                                </p>
                              </div>

                              <div className="bg-white border border-[#e8dfd3] p-3.5 space-y-1">
                                <p className="text-[#6d5c5a] uppercase tracking-wider text-[11px]">
                                  App &amp; Daily Updates
                                </p>
                                <p className="text-[#2b1d1d]">
                                  <strong>Status:</strong>{' '}
                                  {selectedCustomer.isStandaloneLogin
                                    ? 'App Installed & Logged In'
                                    : selectedCustomer.appDownloaded
                                      ? 'App Downloaded'
                                      : 'Website Customer'}
                                </p>
                                <p className="text-[#2b1d1d]">
                                  <strong>Platforms:</strong>{' '}
                                  {selectedCustomer.platforms?.length
                                    ? selectedCustomer.platforms.join(', ')
                                    : 'Web Browser'}
                                </p>
                                <p className="text-[#2b1d1d]">
                                  <strong>Daily Updates:</strong>{' '}
                                  {selectedCustomer.subscribedDailyUpdates ? 'Subscribed' : 'Paused'}
                                </p>
                              </div>

                              <div className="bg-white border border-[#e8dfd3] p-3.5 space-y-1">
                                <p className="text-[#6d5c5a] uppercase tracking-wider text-[11px]">
                                  Shared GPS Location
                                </p>
                                {selectedCustomer.lastLocation ? (
                                  <>
                                    <p className="text-[#2b1d1d]">
                                      {selectedCustomer.lastLocation.areaLabel}
                                    </p>
                                    <p className="text-[#6d5c5a]">
                                      {selectedCustomer.lastLocation.distanceKm !== undefined
                                        ? `${selectedCustomer.lastLocation.distanceKm} km from showroom`
                                        : 'Distance unavailable'}
                                    </p>
                                    <a
                                      href={`https://www.google.com/maps/search/?api=1&query=${selectedCustomer.lastLocation.lat},${selectedCustomer.lastLocation.lng}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[#832729] underline pt-1"
                                    >
                                      <MapPin className="w-3 h-3" />
                                      <span>Open Customer Pin in Google Maps</span>
                                    </a>
                                  </>
                                ) : (
                                  <p className="text-[#6d5c5a]">Location not shared yet</p>
                                )}
                              </div>
                            </div>

                            <div className="grid md:grid-cols-2 gap-4 text-xs">
                              <div className="bg-white border border-[#e8dfd3] p-3.5 space-y-2">
                                <p className="text-[#6d5c5a] uppercase tracking-wider text-[11px]">
                                  Orders Placed ({custOrders.length}) · Total Value{' '}
                                  <strong className="text-[#832729]">
                                    {formatINR(selectedCustomer.totalSpent ?? 0)}
                                  </strong>
                                </p>
                                {custOrders.length === 0 ? (
                                  <p className="text-[#6d5c5a]">No orders placed yet.</p>
                                ) : (
                                  <div className="divide-y divide-[#e8dfd3]">
                                    {custOrders.map((ord) => (
                                      <div
                                        key={ord.id}
                                        className="py-2 flex items-center justify-between gap-2"
                                      >
                                        <div>
                                          <p className="font-mono font-medium text-[#832729]">
                                            {ord.id} · {formatINR(ord.total)}
                                          </p>
                                          <p className="text-[11px] text-[#6d5c5a]">
                                            {ord.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}
                                          </p>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setSelectedOrderId(ord.id);
                                            setActiveTab('orders');
                                          }}
                                          className="px-2.5 py-1 border border-[#e8dfd3] hover:border-[#832729] text-[11px] text-[#832729] cursor-pointer shrink-0"
                                        >
                                          Open Order
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              <div className="bg-white border border-[#e8dfd3] p-3.5 space-y-2">
                                <p className="text-[#6d5c5a] uppercase tracking-wider text-[11px]">
                                  Gold Savings Scheme Policies ({custPolicies.length})
                                </p>
                                {custPolicies.length === 0 ? (
                                  <p className="text-[#6d5c5a]">No savings scheme applications yet.</p>
                                ) : (
                                  <div className="divide-y divide-[#e8dfd3]">
                                    {custPolicies.map((pol) => (
                                      <div
                                        key={pol.id}
                                        className="py-2 flex items-center justify-between gap-2"
                                      >
                                        <div>
                                          <p className="font-mono font-medium text-[#832729]">
                                            {pol.id} · {pol.planName}
                                          </p>
                                          <p className="text-[11px] text-[#6d5c5a]">
                                            Status: {pol.status} · {formatDateTime(pol.createdAt)}
                                          </p>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {customerView === 'downloads' && (
                    <div className="overflow-x-auto">
                      {installsList.length === 0 ? (
                        <p className="py-10 text-center text-sm text-[#6d5c5a]">
                          No downloaded app installs recorded yet.
                        </p>
                      ) : (
                        <table className="w-full text-left border-collapse text-sm">
                          <thead>
                            <tr className="border-b border-[#e8dfd3] text-xs text-[#6d5c5a]">
                              <th className="py-3 pr-4 font-medium">Device ID</th>
                              <th className="py-3 pr-4 font-medium">Platform</th>
                              <th className="py-3 pr-4 font-medium">Launch Mode</th>
                              <th className="py-3 pr-4 font-medium">Customer Login</th>
                              <th className="py-3 pr-4 font-medium">Area</th>
                              <th className="py-3 font-medium">Last Opened</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#e8dfd3]/70">
                            {installsList.map((inst) => (
                              <tr key={inst.id}>
                                <td className="py-3 pr-4 font-mono text-xs text-[#6d5c5a]">
                                  {inst.deviceId}
                                </td>
                                <td className="py-3 pr-4 text-xs text-[#2b1d1d]">{inst.platform}</td>
                                <td className="py-3 pr-4 text-xs">
                                  {inst.isStandalone ? (
                                    <span className="text-[#832729] font-medium">
                                      Installed App Launch
                                    </span>
                                  ) : (
                                    <span className="text-[#6d5c5a]">Browser Install</span>
                                  )}
                                </td>
                                <td className="py-3 pr-4 text-xs tabular-nums">
                                  {inst.customerPhone ? (
                                    <span className="font-medium text-[#2b1d1d]">
                                      {inst.customerName || 'Customer'} (+91 {inst.customerPhone})
                                    </span>
                                  ) : (
                                    <span className="text-[#6d5c5a]">Guest install</span>
                                  )}
                                </td>
                                <td className="py-3 pr-4 text-xs text-[#6d5c5a]">
                                  {inst.lastLocationLabel || '—'}
                                </td>
                                <td className="py-3 text-xs text-[#6d5c5a] whitespace-nowrap">
                                  {formatDateTime(inst.lastOpenedAt)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}

                  {customerView === 'locations' && (
                    <div className="overflow-x-auto">
                      {locationsList.length === 0 ? (
                        <p className="py-10 text-center text-sm text-[#6d5c5a]">
                          No visitor locations shared yet.
                        </p>
                      ) : (
                        <table className="w-full text-left border-collapse text-sm">
                          <thead>
                            <tr className="border-b border-[#e8dfd3] text-xs text-[#6d5c5a]">
                              <th className="py-3 pr-4 font-medium">Shared Area</th>
                              <th className="py-3 pr-4 font-medium">Customer</th>
                              <th className="py-3 pr-4 font-medium">Distance</th>
                              <th className="py-3 pr-4 font-medium">Time</th>
                              <th className="py-3 font-medium text-right">Google Map</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#e8dfd3]/70">
                            {locationsList.map((loc) => (
                              <tr key={loc.id}>
                                <td className="py-3 pr-4 text-xs text-[#2b1d1d]">
                                  {loc.areaLabel}
                                </td>
                                <td className="py-3 pr-4 text-xs font-mono tabular-nums text-[#832729]">
                                  {loc.customerPhone ? `+91 ${loc.customerPhone}` : loc.deviceId}
                                </td>
                                <td className="py-3 pr-4 text-xs tabular-nums">
                                  {loc.distanceKm !== undefined ? `${loc.distanceKm} km` : '—'}
                                </td>
                                <td className="py-3 pr-4 text-xs text-[#6d5c5a] whitespace-nowrap">
                                  {formatDateTime(loc.createdAt)}
                                </td>
                                <td className="py-3 text-right">
                                  <a
                                    href={`https://www.google.com/maps/search/?api=1&query=${loc.lat},${loc.lng}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs text-[#832729] underline"
                                  >
                                    Open Pin
                                  </a>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}

                  {customerView === 'updates' && (
                    <div className="divide-y divide-[#e8dfd3]">
                      {updatesList.map((u) => (
                        <div key={u.id} className="py-3.5 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-medium text-[#832729]">{u.title}</p>
                            <span className="text-xs text-[#6d5c5a] tabular-nums">
                              {formatDateTime(u.createdAt)}
                            </span>
                          </div>
                          <p className="text-sm text-[#2b1d1d]">{u.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* MANAGER: SCHEMES & SHOP SETTINGS */}
          {activeTab === 'settings' && role === 'manager' && (
            <div className="space-y-6">
              <AppQRCodeCard
                allowCustomUrl
                shopName={settings.shopName}
                address={settings.address}
                phone={settings.phone}
                publicAppUrl={settings.publicAppUrl}
                onSavePublicUrl={handleQuickSavePublicUrl}
              />

              <ShopLocationPicker
                token={token}
                settings={settings}
                hasMapsKey={hasMapsKey}
                onSaved={(updated) => {
                  setShopDraft((prev) => ({ ...prev, shopLocation: updated.shopLocation, address: updated.address }));
                }}
                onSessionExpired={onSessionExpired}
              />

              <form
                onSubmit={handleSaveSettingsAndSchemes}
                className="bg-white border border-[#e8dfd3] p-6 space-y-6"
              >
                <div>
                  <h2 className="font-display text-2xl text-[#832729]">
                    Shop Details & Gold Savings Plans
                  </h2>
                  <p className="text-xs text-[#6d5c5a] mt-0.5">
                    Configure showroom information, announcement banner, savings plans, and staff PINs
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <label className="block text-xs text-[#6d5c5a] space-y-1">
                    <span>Shop Name</span>
                    <input
                      type="text"
                      value={shopDraft.shopName}
                      onChange={(e) => setShopDraft({ ...shopDraft, shopName: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d]"
                    />
                  </label>
                  <label className="block text-xs text-[#6d5c5a] space-y-1">
                    <span>Trusted Since (Year)</span>
                    <input
                      type="text"
                      value={shopDraft.sinceYear}
                      onChange={(e) => setShopDraft({ ...shopDraft, sinceYear: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d]"
                    />
                  </label>
                </div>

                <label className="block text-xs text-[#6d5c5a] space-y-1">
                  <span>Top Announcement Banner</span>
                  <input
                    type="text"
                    value={shopDraft.banner}
                    onChange={(e) => setShopDraft({ ...shopDraft, banner: e.target.value })}
                    className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d]"
                  />
                </label>

                <label className="block text-xs text-[#6d5c5a] space-y-1">
                  <span>Published / Custom Public App URL (for Customer QR Codes)</span>
                  <input
                    type="url"
                    value={shopDraft.publicAppUrl || ''}
                    onChange={(e) => setShopDraft({ ...shopDraft, publicAppUrl: e.target.value })}
                    placeholder="https://ajayjewellers.in (paste your published public store link)"
                    className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm font-mono text-[#2b1d1d]"
                  />
                  <span className="block text-[11px] text-[#6d5c5a]">
                    When filled, every customer QR code, downloadable counter poster, and iPhone
                    Safari link uses this public URL so phones never ask for Google login.
                  </span>
                </label>

                <div className="grid sm:grid-cols-3 gap-4">
                  <label className="block text-xs text-[#6d5c5a] space-y-1">
                    <span>Phone</span>
                    <input
                      type="text"
                      value={shopDraft.phone}
                      onChange={(e) => setShopDraft({ ...shopDraft, phone: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d]"
                    />
                  </label>
                  <label className="block text-xs text-[#6d5c5a] space-y-1">
                    <span>Email</span>
                    <input
                      type="email"
                      value={shopDraft.email}
                      onChange={(e) => setShopDraft({ ...shopDraft, email: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d]"
                    />
                  </label>
                  <label className="block text-xs text-[#6d5c5a] space-y-1">
                    <span>WhatsApp (with country code)</span>
                    <input
                      type="text"
                      value={shopDraft.whatsapp}
                      onChange={(e) => setShopDraft({ ...shopDraft, whatsapp: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d]"
                    />
                  </label>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <label className="block text-xs text-[#6d5c5a] space-y-1">
                    <span>Showroom Address</span>
                    <textarea
                      rows={2}
                      value={shopDraft.address}
                      onChange={(e) => setShopDraft({ ...shopDraft, address: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d]"
                    />
                  </label>
                  <label className="block text-xs text-[#6d5c5a] space-y-1">
                    <span>Opening Hours</span>
                    <textarea
                      rows={2}
                      value={shopDraft.hours}
                      onChange={(e) => setShopDraft({ ...shopDraft, hours: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d]"
                    />
                  </label>
                </div>

                <div className="border-t border-[#e8dfd3] pt-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg text-[#2b1d1d]">Gold Savings Plans</h3>
                    <button
                      type="button"
                      onClick={() =>
                        setSchemesDraft([
                          ...schemesDraft,
                          {
                            id: `scheme-${Date.now()}`,
                            name: 'New Monthly Plan',
                            monthlyAmount: 5000,
                            months: 11,
                            benefit: 'Making charges waiver on maturity',
                          },
                        ])
                      }
                      className="px-3 py-1.5 border border-[#832729] text-xs text-[#832729] cursor-pointer"
                    >
                      + Add Plan
                    </button>
                  </div>
                  <div className="space-y-3">
                    {schemesDraft.map((plan, idx) => (
                      <div
                        key={plan.id}
                        className="grid sm:grid-cols-12 gap-2.5 items-center bg-[#faf6f0] border border-[#e8dfd3] p-3"
                      >
                        <input
                          type="text"
                          value={plan.name}
                          onChange={(e) => {
                            const next = [...schemesDraft];
                            next[idx] = { ...plan, name: e.target.value };
                            setSchemesDraft(next);
                          }}
                          placeholder="Plan name"
                          className="sm:col-span-3 px-2.5 py-2 bg-white border border-[#e8dfd3] text-xs"
                        />
                        <input
                          type="number"
                          value={plan.monthlyAmount}
                          onChange={(e) => {
                            const next = [...schemesDraft];
                            next[idx] = { ...plan, monthlyAmount: Number(e.target.value) };
                            setSchemesDraft(next);
                          }}
                          placeholder="Monthly ₹"
                          className="sm:col-span-2 px-2.5 py-2 bg-white border border-[#e8dfd3] text-xs tabular-nums"
                        />
                        <input
                          type="number"
                          value={plan.months}
                          onChange={(e) => {
                            const next = [...schemesDraft];
                            next[idx] = { ...plan, months: Number(e.target.value) };
                            setSchemesDraft(next);
                          }}
                          placeholder="Months"
                          className="sm:col-span-2 px-2.5 py-2 bg-white border border-[#e8dfd3] text-xs tabular-nums"
                        />
                        <input
                          type="text"
                          value={plan.benefit}
                          onChange={(e) => {
                            const next = [...schemesDraft];
                            next[idx] = { ...plan, benefit: e.target.value };
                            setSchemesDraft(next);
                          }}
                          placeholder="Benefit"
                          className="sm:col-span-4 px-2.5 py-2 bg-white border border-[#e8dfd3] text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setSchemesDraft(schemesDraft.filter((_, i) => i !== idx))
                          }
                          className="sm:col-span-1 py-2 text-xs text-rose-700 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-[#e8dfd3] pt-5 grid sm:grid-cols-2 gap-4">
                  <label className="block text-xs text-[#6d5c5a] space-y-1">
                    <span>New Manager PIN (leave blank to keep current)</span>
                    <input
                      type="password"
                      inputMode="numeric"
                      value={shopDraft.managerPin || ''}
                      onChange={(e) => setShopDraft({ ...shopDraft, managerPin: e.target.value })}
                      placeholder="••••"
                      className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm font-mono text-[#2b1d1d]"
                    />
                  </label>
                  <label className="block text-xs text-[#6d5c5a] space-y-1">
                    <span>New Uploader PIN (leave blank to keep current)</span>
                    <input
                      type="password"
                      inputMode="numeric"
                      value={shopDraft.uploaderPin || ''}
                      onChange={(e) =>
                        setShopDraft({ ...shopDraft, uploaderPin: e.target.value })
                      }
                      placeholder="••••"
                      className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm font-mono text-[#2b1d1d]"
                    />
                  </label>
                </div>

                {settingsStatus && (
                  <p className="text-xs text-[#832729] bg-[#f7efe2] border border-[#dcc7a1] px-3 py-2">
                    {settingsStatus}
                  </p>
                )}

                <button
                  type="submit"
                  className="px-6 py-3 bg-[#832729] hover:bg-[#5d1a1c] text-white text-xs uppercase tracking-widest cursor-pointer"
                >
                  Save & Publish All Settings
                </button>
              </form>

              <div className="bg-white border border-[#e8dfd3] p-6 space-y-4">
                <h3 className="font-display text-xl text-[#832729]">
                  Gold Savings Scheme Inquiries ({schemeApps.length})
                </h3>
                {schemeApps.length === 0 ? (
                  <p className="text-sm text-[#6d5c5a]">No savings inquiries yet.</p>
                ) : (
                  <div className="divide-y divide-[#e8dfd3]">
                    {schemeApps.map((app) => {
                      const phoneDigits = app.phone.replace(/\D/g, '').slice(-10);
                      const customerWaHref =
                        phoneDigits.length === 10
                          ? `https://wa.me/91${phoneDigits}?text=${encodeURIComponent(
                              `Namaste ${app.name}, thank you for registering ${app.id} (${app.planName}) with ${settings.shopName}.`
                            )}`
                          : null;
                      return (
                        <div
                          key={app.id}
                          className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div>
                            <p className="text-sm font-medium text-[#2b1d1d]">
                              {app.name} ·{' '}
                              <span className="tabular-nums text-[#6d5c5a]">{app.phone}</span>
                            </p>
                            <p className="text-xs text-[#6d5c5a]">
                              Plan: <strong className="text-[#832729]">{app.planName}</strong> ·{' '}
                              {app.id} · {formatDateTime(app.createdAt)}
                            </p>
                            {app.message && (
                              <p className="text-xs text-[#2b1d1d] mt-1">{app.message}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {customerWaHref && (
                              <a
                                href={customerWaHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 py-1.5 border border-[#832729] text-xs text-[#832729] hover:bg-[#832729] hover:text-white transition-colors whitespace-nowrap"
                              >
                                WhatsApp
                              </a>
                            )}
                            <select
                              value={app.status}
                              onChange={(e) =>
                                void updateSchemeAppStatus(
                                  app.id,
                                  e.target.value as 'new' | 'contacted' | 'enrolled'
                                )
                              }
                              className="px-3 py-1.5 bg-[#faf6f0] border border-[#e8dfd3] text-xs cursor-pointer"
                            >
                              <option value="new">New Inquiry</option>
                              <option value="contacted">Contacted</option>
                              <option value="enrolled">Enrolled</option>
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
