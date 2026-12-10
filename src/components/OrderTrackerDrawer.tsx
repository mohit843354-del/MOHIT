import { useCallback, useEffect, useState } from 'react';
import { Check, Package, QrCode, Search, X } from 'lucide-react';
import type { Order } from '../types';
import {
  formatDateTime,
  formatINR,
  ORDER_PIPELINE_STEPS,
  ORDER_STATUS_META,
} from '../utils/format';

interface OrderTrackerDrawerProps {
  open: boolean;
  onClose: () => void;
  onOpenScanner?: () => void;
  initialQuery?: string;
  recentOrderIds: string[];
  latestRealtimeOrder: Order | null;
}

export function OrderTrackerDrawer({
  open,
  onClose,
  onOpenScanner,
  initialQuery = '',
  recentOrderIds,
  latestRealtimeOrder,
}: OrderTrackerDrawerProps) {
  const [query, setQuery] = useState(initialQuery);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  const performLookup = useCallback(async (searchValue: string) => {
    const trimmed = searchValue.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    setSearched(true);
    try {
      const res = await fetch(`/api/orders/track?q=${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not locate order.');
      setOrders(data.orders || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to track order.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open && initialQuery) {
      setQuery(initialQuery);
      void performLookup(initialQuery);
    }
  }, [open, initialQuery, performLookup]);

  // Apply real-time order updates seamlessly if the currently viewed order changes
  useEffect(() => {
    if (!latestRealtimeOrder) return;
    setOrders((prev) =>
      prev.map((o) => (o.id === latestRealtimeOrder.id ? latestRealtimeOrder : o))
    );
  }, [latestRealtimeOrder]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]">
      <div
        className="w-full max-w-lg bg-[#faf6f0] h-full flex flex-col border-l border-[#e8dfd3]"
        role="dialog"
        aria-label="Live Order Tracker"
      >
        <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-[#e8dfd3]">
          <div className="flex items-center gap-2.5">
            <Package className="w-5 h-5 text-[#832729]" />
            <h2 className="font-display text-xl text-[#2b1d1d]">Live Order Tracker</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#6d5c5a] hover:text-[#2b1d1d] rounded-md transition-colors"
            aria-label="Close tracker"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void performLookup(query);
            }}
            className="bg-white border border-[#e8dfd3] p-4 space-y-3"
          >
            <label className="block text-xs text-[#6d5c5a]">
              Enter Order ID (e.g. AJ-1042) or registered 10-digit mobile number
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#6d5c5a] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="AJ-1042 or 9835211044"
                  className="w-full pl-9 pr-3 py-2.5 border border-[#e8dfd3] bg-[#faf6f0] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !query.trim()}
                className="px-5 py-2.5 bg-[#832729] hover:bg-[#5d1a1c] disabled:opacity-50 text-white text-xs uppercase tracking-widest whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {loading ? 'Checking' : 'Track'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#6d5c5a]">
              <div className="flex flex-wrap items-center gap-2">
                <span>Quick lookup:</span>
                {[...new Set([...recentOrderIds, 'AJ-1042', 'AJ-1041'])].slice(0, 4).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setQuery(id);
                      void performLookup(id);
                    }}
                    className="font-mono text-[#832729] underline underline-offset-2 hover:text-[#b88635] cursor-pointer"
                  >
                    {id}
                  </button>
                ))}
              </div>
              {onOpenScanner && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenScanner();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs text-[#832729] hover:text-[#b88635] underline underline-offset-4 cursor-pointer shrink-0"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Scan Order QR</span>
                </button>
              )}
            </div>
          </form>

          {error && (
            <div className="bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
              {error}
            </div>
          )}

          {searched && !loading && orders.length === 0 && !error && (
            <div className="bg-white border border-[#e8dfd3] p-8 text-center space-y-2">
              <p className="font-display text-lg text-[#2b1d1d]">No matching orders found</p>
              <p className="text-sm text-[#6d5c5a]">
                Verify your Order ID (for example, AJ-1042) or enter the mobile number used at
                checkout.
              </p>
            </div>
          )}

          {orders.map((order) => {
            const meta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.pending;
            return (
              <div key={order.id} className="bg-white border border-[#e8dfd3] p-5 space-y-5">
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#e8dfd3]">
                  <div>
                    <span className="text-xs text-[#6d5c5a]">
                      Placed {formatDateTime(order.createdAt)}
                    </span>
                    <h3 className="font-mono text-xl font-medium text-[#832729] mt-0.5">
                      {order.id}
                    </h3>
                    <p className="text-sm text-[#2b1d1d] mt-0.5">{order.customerName}</p>
                  </div>
                  <span
                    className={`px-2.5 py-1 text-xs font-medium border ${meta.bgClass} ${meta.textClass} ${meta.borderClass} whitespace-nowrap shrink-0`}
                  >
                    {meta.label}
                  </span>
                </div>

                {order.status === 'cancelled' ? (
                  <div className="bg-rose-50 border border-rose-200 p-4 text-sm text-rose-900">
                    This order was cancelled. {order.notes ? `Note: ${order.notes}` : ''}
                  </div>
                ) : (
                  <ol className="space-y-3">
                    {ORDER_PIPELINE_STEPS.map((step, idx) => {
                      const done = meta.stepIndex >= idx;
                      const current = meta.stepIndex === idx;
                      return (
                        <li key={step.status} className="flex items-start gap-3">
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border text-xs mt-0.5 ${
                              done
                                ? 'bg-[#832729] border-[#832729] text-white'
                                : 'bg-[#faf6f0] border-[#e8dfd3] text-[#6d5c5a]'
                            }`}
                          >
                            {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                          </div>
                          <div>
                            <p
                              className={`text-sm ${
                                current
                                  ? 'font-semibold text-[#832729]'
                                  : done
                                    ? 'font-medium text-[#2b1d1d]'
                                    : 'text-[#6d5c5a]'
                              }`}
                            >
                              {step.title}
                            </p>
                            <p className="text-xs text-[#6d5c5a]">{step.subtitle}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}

                {order.notes && order.status !== 'cancelled' && (
                  <div className="bg-[#faf6f0] border border-[#e8dfd3] px-3.5 py-2.5 text-xs text-[#2b1d1d]">
                    <span className="text-[#6d5c5a]">Atelier Note: </span>
                    {order.notes}
                  </div>
                )}

                <div className="border-t border-[#e8dfd3] pt-4 space-y-2 text-sm">
                  {order.items.map((item) => (
                    <div key={item.productId} className="flex justify-between gap-4">
                      <span className="text-[#2b1d1d]">
                        {item.name} × {item.quantity}
                      </span>
                      <span className="tabular-nums text-[#2b1d1d]">
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between pt-2 border-t border-[#e8dfd3]/70 font-semibold text-[#832729]">
                    <span>Total (incl. 3% GST)</span>
                    <span className="tabular-nums">{formatINR(order.total)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
