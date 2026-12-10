import { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  LocateFixed,
  MapPin,
  Phone,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  CustomerLocationInfo,
  CustomerProfile,
  DailyUpdateMessage,
  LiveGoldRates,
} from '../types';
import { formatDateTime, formatINR } from '../utils/format';

function CompactLiveGoldTicker({ liveRates }: { liveRates?: LiveGoldRates }) {
  if (!liveRates) return null;

  const cards = [
    {
      label: '24K · 10g',
      price: liveRates.k24_10g ?? liveRates.k24 * 10,
      delta: liveRates.delta24_10g ?? liveRates.delta24 * 10,
    },
    {
      label: '22K · 10g',
      price: liveRates.k22_10g ?? liveRates.k22 * 10,
      delta: liveRates.delta22_10g ?? liveRates.delta22 * 10,
    },
    {
      label: '18K · 10g',
      price: liveRates.k18_10g ?? liveRates.k18 * 10,
      delta: liveRates.delta18_10g ?? liveRates.delta18 * 10,
    },
  ];

  return (
    <div className="bg-[#832729] border border-[#b88635]/60 p-3 text-white space-y-2">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="uppercase tracking-[0.16em] text-[#eed7a1] font-medium flex items-center gap-1.5">
          <span
            className={`inline-block w-1.5 h-1.5 animate-pulse ${
              liveRates.direction === 'down'
                ? 'bg-[#fb7185]'
                : liveRates.direction === 'up'
                  ? 'bg-[#4ade80]'
                  : 'bg-[#eed7a1]'
            }`}
          />
          <span>Live Bullion Rate</span>
        </span>
        <span className="text-[#f7efe2]/75 tabular-nums">±₹450 live</span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {cards.map((card) => {
          const isDown =
            card.delta < 0 || (card.delta === 0 && liveRates.direction === 'down');
          const isUp = card.delta > 0 || (card.delta === 0 && liveRates.direction === 'up');
          const flashClass = isDown
            ? 'animate-rate-flash-down'
            : isUp
              ? 'animate-rate-flash-up'
              : '';
          const textFlashClass = isDown
            ? 'animate-rate-text-down'
            : isUp
              ? 'animate-rate-text-up'
              : '';
          const signDelta = `${card.delta >= 0 ? '+' : '-'}₹${Math.abs(card.delta)}`;

          return (
            <div
              key={card.label}
              className="relative overflow-hidden bg-[#5d1a1c] border border-[#9b3a3c] px-2 py-2 text-center"
            >
              {liveRates.tickedAt && flashClass && (
                <span
                  key={`${card.label}-${liveRates.tickedAt}`}
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 ${flashClass}`}
                />
              )}
              <div className="relative z-10">
                <span className="block text-[10px] uppercase tracking-wider text-[#eed7a1]">
                  {card.label}
                </span>
                <strong
                  key={`${card.label}-p-${liveRates.tickedAt}`}
                  className={`block font-display text-sm sm:text-base font-semibold tabular-nums mt-0.5 ${textFlashClass}`}
                >
                  {formatINR(card.price)}
                </strong>
                <span
                  className={`block font-mono text-[10px] tabular-nums mt-0.5 ${
                    isDown
                      ? 'text-[#fb7185]'
                      : isUp
                        ? 'text-[#4ade80]'
                        : 'text-[#eed7a1]'
                  }`}
                >
                  {isDown ? '▼' : isUp ? '▲' : '•'} {signDelta}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface LocationPromptModalProps {
  open: boolean;
  shopName: string;
  loading: boolean;
  error: string | null;
  onAllowLocation: () => void;
  onDismiss: () => void;
}

export function LocationPromptModal({
  open,
  shopName,
  loading,
  error,
  onAllowLocation,
  onDismiss,
}: LocationPromptModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2b1d1d]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-prompt-title"
    >
      <div className="bg-white border border-[#dcc7a1] max-w-md w-full p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#faf6f0] border border-[#dcc7a1] flex items-center justify-center text-[#832729] shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#956a25]">
                {shopName} · Store Locator
              </p>
              <h2 id="location-prompt-title" className="font-display text-xl text-[#2b1d1d]">
                Share Your Location
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="p-1 text-[#6d5c5a] hover:text-[#2b1d1d] cursor-pointer"
            aria-label="Close location request"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#6d5c5a] leading-relaxed">
          Allow location access so we can calculate your exact travel distance to our Araria
          showroom on Google Maps and verify local insured delivery availability.
        </p>

        {error && (
          <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={onAllowLocation}
            disabled={loading}
            className="flex-1 py-3 px-4 bg-[#832729] hover:bg-[#5d1a1c] disabled:opacity-50 text-white text-xs uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <LocateFixed className="w-4 h-4" />
            <span>{loading ? 'Detecting Location...' : 'Allow Location'}</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="py-3 px-4 border border-[#e8dfd3] hover:border-[#b88635] text-xs uppercase tracking-widest text-[#2b1d1d] cursor-pointer transition-colors"
          >
            Not Now
          </button>
        </div>
      </div>
    </div>
  );
}

interface CustomerMobileLoginModalProps {
  open: boolean;
  shopName: string;
  isStandaloneApp: boolean;
  deviceId: string;
  customerLocation: CustomerLocationInfo | null;
  existingCustomer: CustomerProfile | null;
  liveRates?: LiveGoldRates;
  onSuccess: (customer: CustomerProfile, updates: DailyUpdateMessage[]) => void;
  onClose: () => void;
}

export function CustomerMobileLoginModal({
  open,
  shopName,
  isStandaloneApp,
  deviceId,
  customerLocation,
  existingCustomer,
  liveRates,
  onSuccess,
  onClose,
}: CustomerMobileLoginModalProps) {
  const [phone, setPhone] = useState(existingCustomer?.phone || '');
  const [name, setName] = useState(
    existingCustomer?.name && existingCustomer.name !== 'Valued Customer'
      ? existingCustomer.name
      : ''
  );
  const [subscribeDaily, setSubscribeDaily] = useState(
    existingCustomer?.subscribedDailyUpdates ?? true
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPhone(existingCustomer?.phone || '');
    setName(
      existingCustomer?.name && existingCustomer.name !== 'Valued Customer'
        ? existingCustomer.name
        : ''
    );
    setSubscribeDaily(existingCustomer?.subscribedDailyUpdates ?? true);
    setError(null);
  }, [
    open,
    existingCustomer?.phone,
    existingCustomer?.name,
    existingCustomer?.subscribedDailyUpdates,
  ]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const digits = phone.replace(/\D/g, '').slice(-10);
    if (digits.length !== 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/customers/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: digits,
          name: name.trim(),
          deviceId,
          isStandalone: isStandaloneApp,
          subscribedDailyUpdates: subscribeDaily,
          location: customerLocation ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not complete mobile login.');

      if (
        subscribeDaily &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'default'
      ) {
        void Notification.requestPermission().catch(() => {});
      }

      onSuccess(
        data.customer as CustomerProfile,
        Array.isArray(data.dailyUpdates) ? (data.dailyUpdates as DailyUpdateMessage[]) : []
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log in right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2b1d1d]/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-login-title"
    >
      <div className="bg-white border border-[#dcc7a1] max-w-md w-full p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#832729] text-[#eed7a1] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#956a25]">
                {isStandaloneApp ? `${shopName} Phone App` : `${shopName} Daily Updates`}
              </p>
              <h2 id="customer-login-title" className="font-display text-2xl text-[#2b1d1d]">
                {existingCustomer ? 'Update Customer Number' : 'Mobile Number Login'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#6d5c5a] hover:text-[#2b1d1d] cursor-pointer"
            aria-label="Close mobile login modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#6d5c5a] leading-relaxed">
          {isStandaloneApp
            ? 'Welcome to the Ajay Jewellers app! Sign in once with your mobile number to receive daily gold rate alerts, festive offers, and instant policy/order updates.'
            : 'Log in with your mobile number to unlock daily gold rate notifications, showroom alerts, and synced mobile app preferences.'}
        </p>

        <CompactLiveGoldTicker liveRates={liveRates} />

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <label className="block text-xs text-[#6d5c5a] space-y-1">
            <span>Mobile Number (10 digits) *</span>
            <div className="relative">
              <Phone className="w-4 h-4 text-[#956a25] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                required
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 9835012345"
                className="w-full pl-9 pr-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d] tabular-nums focus:outline-none focus:border-[#b88635]"
              />
            </div>
          </label>

          <label className="block text-xs text-[#6d5c5a] space-y-1">
            <span>Full Name (Optional)</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name for personalised updates"
              className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
            />
          </label>

          <label className="flex items-start gap-2.5 bg-[#faf6f0] border border-[#dcc7a1] p-3 text-xs text-[#2b1d1d] cursor-pointer">
            <input
              type="checkbox"
              checked={subscribeDaily}
              onChange={(e) => setSubscribeDaily(e.target.checked)}
              className="mt-0.5 accent-[#832729]"
            />
            <span>
              <strong>Daily Gold Rate &amp; Offer Messages:</strong> Send me daily 24K/22K rate
              updates and showroom announcements in my app inbox.
            </span>
          </label>

          {error && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-3 bg-[#832729] hover:bg-[#5d1a1c] disabled:opacity-50 text-white text-xs uppercase tracking-widest font-medium cursor-pointer transition-colors"
            >
              {submitting ? 'Signing In...' : 'Continue & Subscribe'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-3 border border-[#e8dfd3] hover:border-[#b88635] text-xs uppercase tracking-widest text-[#2b1d1d] cursor-pointer"
            >
              Skip
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DailyUpdatesDrawerProps {
  open: boolean;
  shopName: string;
  updates: DailyUpdateMessage[];
  customer: CustomerProfile | null;
  customerLocation: CustomerLocationInfo | null;
  liveRates?: LiveGoldRates;
  onClose: () => void;
  onOpenMobileLogin: () => void;
  onRequestLocation: () => void;
  onToggleDailySubscription: (nextValue: boolean) => void;
}

export function DailyUpdatesDrawer({
  open,
  shopName,
  updates,
  customer,
  customerLocation,
  liveRates,
  onClose,
  onOpenMobileLogin,
  onRequestLocation,
  onToggleDailySubscription,
}: DailyUpdatesDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2b1d1d]/55 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Daily Updates and Customer App Profile"
    >
      <div className="bg-white w-full max-w-md h-full border-l border-[#e8dfd3] flex flex-col shadow-2xl">
        <div className="px-6 py-4 bg-[#832729] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Bell className="w-5 h-5 text-[#eed7a1]" />
            <div>
              <h2 className="font-display text-xl">Daily Showroom Updates</h2>
              <p className="text-[11px] text-[#eed7a1]/85">
                {shopName} · Live Gold Rates &amp; Alerts
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#f7efe2] hover:text-white cursor-pointer"
            aria-label="Close daily updates"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 border-b border-[#e8dfd3] bg-[#faf6f0] space-y-3">
          <CompactLiveGoldTicker liveRates={liveRates} />
          {customer ? (
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-widest text-[#956a25]">
                  Logged-In Customer
                </p>
                <p className="font-display text-lg text-[#2b1d1d] mt-0.5">{customer.name}</p>
                <p className="text-xs text-[#6d5c5a] tabular-nums">+91 {customer.phone}</p>
              </div>
              <button
                type="button"
                onClick={onOpenMobileLogin}
                className="px-3 py-1.5 border border-[#dcc7a1] bg-white text-xs text-[#832729] hover:border-[#832729] cursor-pointer"
              >
                Switch Number
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[#2b1d1d]">Not Signed In Yet</p>
                <p className="text-xs text-[#6d5c5a]">
                  Log in with your 10-digit number for daily alerts.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenMobileLogin}
                className="px-4 py-2 bg-[#832729] text-white text-xs uppercase tracking-widest whitespace-nowrap cursor-pointer"
              >
                Mobile Login
              </button>
            </div>
          )}

          {customer && (
            <label className="flex items-center justify-between gap-3 bg-white border border-[#e8dfd3] px-3 py-2 text-xs cursor-pointer">
              <span className="text-[#2b1d1d] font-medium">Receive Daily Rate Updates</span>
              <input
                type="checkbox"
                checked={customer.subscribedDailyUpdates}
                onChange={(e) => onToggleDailySubscription(e.target.checked)}
                className="accent-[#832729]"
              />
            </label>
          )}

          <div className="flex items-center justify-between gap-2 text-xs text-[#6d5c5a]">
            <span className="truncate">
              Location:{' '}
              <strong className="text-[#2b1d1d]">
                {customerLocation ? customerLocation.areaLabel : 'Not shared'}
              </strong>
            </span>
            <button
              type="button"
              onClick={onRequestLocation}
              className="text-[#832729] underline underline-offset-4 shrink-0 cursor-pointer"
            >
              {customerLocation ? 'Update' : 'Share'}
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {updates.length === 0 ? (
            <div className="text-center py-12 text-sm text-[#6d5c5a]">
              No daily updates posted yet. Check back soon!
            </div>
          ) : (
            updates.map((u, idx) => (
              <article
                key={u.id}
                className={`border p-4 space-y-2 ${
                  idx === 0 ? 'bg-[#faf6f0] border-[#dcc7a1]' : 'bg-white border-[#e8dfd3]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#832729]">
                    <Sparkles className="w-3.5 h-3.5 text-[#b88635] shrink-0" />
                    <span>{u.title}</span>
                  </div>
                  {idx === 0 && (
                    <span className="text-[10px] uppercase tracking-widest bg-[#832729] text-white px-2 py-0.5 shrink-0">
                      Latest
                    </span>
                  )}
                </div>

                <p className="text-sm text-[#2b1d1d] leading-relaxed whitespace-pre-line">
                  {u.message}
                </p>

                {(u.k24_10g || u.k22_10g || u.k18_10g) && (
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#e8dfd3] text-center text-xs tabular-nums">
                    {u.k24_10g && (
                      <div className="bg-white border border-[#e8dfd3] p-1.5">
                        <span className="block text-[10px] text-[#6d5c5a]">24K / 10g</span>
                        <strong className="text-[#832729]">{formatINR(u.k24_10g)}</strong>
                      </div>
                    )}
                    {u.k22_10g && (
                      <div className="bg-white border border-[#e8dfd3] p-1.5">
                        <span className="block text-[10px] text-[#6d5c5a]">22K / 10g</span>
                        <strong className="text-[#832729]">{formatINR(u.k22_10g)}</strong>
                      </div>
                    )}
                    {u.k18_10g && (
                      <div className="bg-white border border-[#e8dfd3] p-1.5">
                        <span className="block text-[10px] text-[#6d5c5a]">18K / 10g</span>
                        <strong className="text-[#832729]">{formatINR(u.k18_10g)}</strong>
                      </div>
                    )}
                  </div>
                )}

                <p className="text-[11px] text-[#6d5c5a] flex items-center gap-1 pt-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                  <span>{formatDateTime(u.createdAt)}</span>
                </p>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
