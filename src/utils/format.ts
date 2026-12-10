import type { OrderStatus } from '../types';

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; stepIndex: number; textClass: string; bgClass: string; borderClass: string }
> = {
  pending: {
    label: 'Order Placed',
    stepIndex: 0,
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
  },
  confirmed: {
    label: 'Confirmed',
    stepIndex: 1,
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50',
    borderClass: 'border-sky-200',
  },
  crafting: {
    label: 'Crafting & Hallmark',
    stepIndex: 2,
    textClass: 'text-indigo-800',
    bgClass: 'bg-indigo-50',
    borderClass: 'border-indigo-200',
  },
  ready: {
    label: 'Ready for Pickup / Dispatch',
    stepIndex: 3,
    textClass: 'text-[#832729]',
    bgClass: 'bg-[#f7efe2]',
    borderClass: 'border-[#dcc7a1]',
  },
  completed: {
    label: 'Completed',
    stepIndex: 4,
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200',
  },
  cancelled: {
    label: 'Cancelled',
    stepIndex: -1,
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50',
    borderClass: 'border-rose-200',
  },
};

export const ORDER_PIPELINE_STEPS: { status: OrderStatus; title: string; subtitle: string }[] = [
  { status: 'pending', title: 'Order Placed', subtitle: 'Received at Ajay Jewellers desk' },
  { status: 'confirmed', title: 'Confirmed', subtitle: 'Stock verified & reserved' },
  { status: 'crafting', title: 'Crafting & Hallmark', subtitle: 'BIS quality & polish check' },
  { status: 'ready', title: 'Ready for Pickup / Dispatch', subtitle: 'Insured packaging complete' },
  { status: 'completed', title: 'Completed', subtitle: 'Delivered or collected at store' },
];
