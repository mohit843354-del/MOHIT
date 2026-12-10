import { useState } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X, CheckCircle2 } from 'lucide-react';
import type { FulfillmentType, Order, PaymentMethod, Product } from '../types';
import { formatINR } from '../utils/format';
import { JewelleryMedia } from './JewelleryMedia';

export interface BagLineItem {
  product: Product;
  quantity: number;
}

interface BagCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  items: BagLineItem[];
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onOrderSuccess: (order: Order) => void;
  onOpenTracker: (orderId: string) => void;
}

export function BagCheckoutDrawer({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  onOrderSuccess,
  onOpenTracker,
}: BagCheckoutDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [fulfillmentType, setFulfillmentType] = useState<FulfillmentType>('delivery');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const gstAmount = Math.round(subtotal * 0.03);
  const total = subtotal + gstAmount;

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          fulfillmentType,
          paymentMethod,
          address,
          notes,
          items: items.map((line) => ({
            productId: line.product.id,
            quantity: line.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not place order.');
      }
      const created = data as Order;
      setConfirmedOrder(created);
      onOrderSuccess(created);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerEmail('');
      setAddress('');
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order right now.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleCloseDrawer() {
    setConfirmedOrder(null);
    setError(null);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]">
      <div
        className="w-full max-w-lg bg-[#faf6f0] h-full flex flex-col border-l border-[#e8dfd3]"
        role="dialog"
        aria-label="Shopping Bag and Checkout"
      >
        <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-[#e8dfd3]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#832729]" />
            <h2 className="font-display text-xl text-[#2b1d1d]">
              {confirmedOrder ? 'Order Confirmed' : 'Your Jewellery Bag'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCloseDrawer}
            className="p-2 text-[#6d5c5a] hover:text-[#2b1d1d] rounded-md transition-colors"
            aria-label="Close bag"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {confirmedOrder ? (
            <div className="bg-white border border-[#e8dfd3] p-6 space-y-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs uppercase tracking-widest text-[#6d5c5a]">
                    Receipt & Live Tracking ID
                  </p>
                  <h3 className="font-display text-2xl text-[#832729] mt-0.5 font-mono">
                    {confirmedOrder.id}
                  </h3>
                  <p className="text-sm text-[#6d5c5a] mt-1">
                    Thank you, {confirmedOrder.customerName}. Our desk has received your order and
                    reserved your piece(s).
                  </p>
                </div>
              </div>

              <div className="border-t border-b border-[#e8dfd3] py-4 space-y-2 text-sm">
                {confirmedOrder.items.map((item) => (
                  <div key={item.productId} className="flex justify-between gap-4">
                    <span className="text-[#2b1d1d]">
                      {item.name} × {item.quantity}
                    </span>
                    <span className="tabular-nums font-medium text-[#2b1d1d]">
                      {formatINR(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between text-[#6d5c5a] pt-2 border-t border-[#e8dfd3]/60">
                  <span>GST (3%)</span>
                  <span className="tabular-nums">{formatINR(confirmedOrder.gstAmount)}</span>
                </div>
                <div className="flex justify-between font-semibold text-base text-[#832729]">
                  <span>Total Payable</span>
                  <span className="tabular-nums">{formatINR(confirmedOrder.total)}</span>
                </div>
              </div>

              <div className="text-xs text-[#6d5c5a] space-y-1">
                <p>
                  Fulfillment:{' '}
                  <strong className="text-[#2b1d1d]">
                    {confirmedOrder.fulfillmentType === 'pickup'
                      ? 'Store Pickup (Araria)'
                      : `Home Delivery — ${confirmedOrder.address}`}
                  </strong>
                </p>
                <p>
                  Payment:{' '}
                  <strong className="text-[#2b1d1d]">
                    {confirmedOrder.paymentMethod === 'pay_at_store'
                      ? 'Pay at Store'
                      : 'Cash / UPI on Delivery'}
                  </strong>
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const id = confirmedOrder.id;
                    setConfirmedOrder(null);
                    onClose();
                    onOpenTracker(id);
                  }}
                  className="flex-1 py-3 px-4 bg-[#832729] text-white text-xs uppercase tracking-widest hover:bg-[#5d1a1c] transition-colors cursor-pointer"
                >
                  Track Live Status
                </button>
                <button
                  type="button"
                  onClick={handleCloseDrawer}
                  className="py-3 px-4 border border-[#e8dfd3] bg-white text-[#2b1d1d] text-xs uppercase tracking-widest hover:bg-[#faf6f0] transition-colors cursor-pointer"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="bg-white border border-[#e8dfd3] p-8 text-center space-y-3">
              <ShoppingBag className="w-8 h-8 text-[#b88635] mx-auto" />
              <h3 className="font-display text-xl text-[#2b1d1d]">Your bag is empty</h3>
              <p className="text-sm text-[#6d5c5a]">
                Select any hallmarked gold, diamond, silver, or bridal piece from our collection to
                reserve or order.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="space-y-3">
                {items.map(({ product, quantity }) => (
                  <div
                    key={product.id}
                    className="bg-white border border-[#e8dfd3] p-3.5 flex gap-3.5 items-center"
                  >
                    <div className="w-20 h-20 shrink-0 overflow-hidden bg-[#faf6f0] border border-[#e8dfd3]">
                      <JewelleryMedia
                        src={product.imageUrl}
                        alt={product.name}
                        category={product.category}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-[#6d5c5a]">
                        {product.purity} · {product.weightGrams}g
                      </p>
                      <h3 className="font-display text-base text-[#2b1d1d] truncate">
                        {product.name}
                      </h3>
                      <p className="text-sm font-semibold text-[#956a25] tabular-nums mt-0.5">
                        {formatINR(product.price * quantity)}
                      </p>
                      <div className="flex items-center justify-between mt-2">
                        <div className="inline-flex items-center border border-[#e8dfd3] bg-[#faf6f0]">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, -1)}
                            className="p-1.5 text-[#2b1d1d] hover:bg-white transition-colors"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-3 text-xs font-medium tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, 1)}
                            disabled={quantity >= product.stock}
                            className="p-1.5 text-[#2b1d1d] hover:bg-white disabled:opacity-40 transition-colors"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(product.id)}
                          className="p-1.5 text-[#6d5c5a] hover:text-rose-700 transition-colors"
                          aria-label={`Remove ${product.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-white border border-[#e8dfd3] p-4 space-y-2 text-sm">
                <div className="flex justify-between text-[#6d5c5a]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatINR(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#6d5c5a]">
                  <span>Estimated GST (3%)</span>
                  <span className="tabular-nums">{formatINR(gstAmount)}</span>
                </div>
                <div className="flex justify-between text-[#6d5c5a]">
                  <span>Insured Delivery</span>
                  <span className="text-emerald-700 font-medium">
                    {subtotal >= 10000 ? 'Complimentary' : 'Standard'}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#e8dfd3] text-base font-semibold text-[#2b1d1d]">
                  <span>Order Total</span>
                  <span className="tabular-nums text-[#832729]">{formatINR(total)}</span>
                </div>
              </div>

              <form onSubmit={handleCheckout} className="bg-white border border-[#e8dfd3] p-5 space-y-4">
                <h3 className="font-display text-lg text-[#832729]">Customer & Delivery Details</h3>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFulfillmentType('delivery');
                      setPaymentMethod('cod');
                    }}
                    className={`py-2.5 px-3 text-xs font-medium border transition-colors cursor-pointer ${
                      fulfillmentType === 'delivery'
                        ? 'bg-[#832729] text-white border-[#832729]'
                        : 'bg-[#faf6f0] text-[#2b1d1d] border-[#e8dfd3]'
                    }`}
                  >
                    Insured Home Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFulfillmentType('pickup');
                      setPaymentMethod('pay_at_store');
                    }}
                    className={`py-2.5 px-3 text-xs font-medium border transition-colors cursor-pointer ${
                      fulfillmentType === 'pickup'
                        ? 'bg-[#832729] text-white border-[#832729]'
                        : 'bg-[#faf6f0] text-[#2b1d1d] border-[#e8dfd3]'
                    }`}
                  >
                    Reserve & Store Pickup
                  </button>
                </div>

                <label className="block text-xs text-[#6d5c5a] space-y-1">
                  <span>Full Name *</span>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Ananya Verma"
                    className="w-full px-3 py-2.5 border border-[#e8dfd3] bg-[#faf6f0] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                  />
                </label>

                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="block text-xs text-[#6d5c5a] space-y-1">
                    <span>Mobile Number *</span>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="10-digit number"
                      className="w-full px-3 py-2.5 border border-[#e8dfd3] bg-[#faf6f0] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                    />
                  </label>
                  <label className="block text-xs text-[#6d5c5a] space-y-1">
                    <span>Email (Optional)</span>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full px-3 py-2.5 border border-[#e8dfd3] bg-[#faf6f0] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                    />
                  </label>
                </div>

                {fulfillmentType === 'delivery' && (
                  <label className="block text-xs text-[#6d5c5a] space-y-1">
                    <span>Complete Delivery Address & PIN Code *</span>
                    <textarea
                      required
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="House/Street, Landmark, City, PIN Code"
                      className="w-full px-3 py-2.5 border border-[#e8dfd3] bg-[#faf6f0] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                    />
                  </label>
                )}

                <label className="block text-xs text-[#6d5c5a] space-y-1">
                  <span>Payment Method</span>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2.5 border border-[#e8dfd3] bg-[#faf6f0] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                  >
                    <option value="cod">Cash / UPI on Delivery</option>
                    <option value="pay_at_store">Pay at Store Counter</option>
                  </select>
                </label>

                <label className="block text-xs text-[#6d5c5a] space-y-1">
                  <span>Sizing or Gift Note (Optional)</span>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Ring size 14, gift wrap"
                    className="w-full px-3 py-2.5 border border-[#e8dfd3] bg-[#faf6f0] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                  />
                </label>

                {error && (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 bg-[#b88635] hover:bg-[#956a25] disabled:opacity-50 text-white text-xs uppercase tracking-widest font-medium transition-colors cursor-pointer"
                >
                  {submitting ? 'Confirming Order...' : `Place Order (${formatINR(total)})`}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
