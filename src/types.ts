export type JewelleryCategory = 'gold' | 'diamond' | 'silver' | 'bridal' | 'bullion';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'crafting'
  | 'ready'
  | 'completed'
  | 'cancelled';

export type FulfillmentType = 'delivery' | 'pickup';
export type PaymentMethod = 'cod' | 'pay_at_store';
export type StaffRole = 'manager' | 'uploader';

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: JewelleryCategory;
  type: string;
  purity: string;
  weightGrams: number;
  price: number;
  stock: number;
  featured: boolean;
  imageUrl: string;
  description: string;
  updatedAt: string;
}

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  purity: string;
  weightGrams: number;
  price: number;
  quantity: number;
  imageUrl: string;
}

export interface Order {
  id: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  fulfillmentType: FulfillmentType;
  address: string;
  paymentMethod: PaymentMethod;
  items: OrderItem[];
  subtotal: number;
  gstAmount: number;
  total: number;
  status: OrderStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface GoldRates {
  k24: number;
  k22: number;
  k18: number;
  updatedLabel: string;
  updatedAt?: string;
}

export type MarketDirection = 'up' | 'down' | 'flat';

export interface LiveGoldRates extends GoldRates {
  k24_10g?: number;
  k22_10g?: number;
  k18_10g?: number;
  delta24: number;
  delta22: number;
  delta18: number;
  delta24_10g?: number;
  delta22_10g?: number;
  delta18_10g?: number;
  net24: number;
  net22: number;
  net18: number;
  net24_10g?: number;
  net22_10g?: number;
  net18_10g?: number;
  direction: MarketDirection;
  tickedAt: string;
}

export interface ShopLocation {
  placeId?: string;
  name: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  googleMapsUri?: string;
  updatedAt?: string;
}

export interface ShopSettings {
  shopName: string;
  banner: string;
  sinceYear: string;
  phone: string;
  email: string;
  whatsapp: string;
  address: string;
  hours: string;
  publicAppUrl?: string;
  shopLocation?: ShopLocation;
}

export interface CustomerLocationInfo {
  lat: number;
  lng: number;
  areaLabel: string;
  accuracyMeters?: number;
  distanceKm?: number;
  source: 'gps' | 'manual';
  updatedAt: string;
}

export interface CustomerProfile {
  id: string;
  phone: string;
  name: string;
  email?: string;
  address?: string;
  deviceIds: string[];
  appDownloaded: boolean;
  isStandaloneLogin: boolean;
  lastLocation?: CustomerLocationInfo;
  subscribedDailyUpdates: boolean;
  lastSeenUpdateId?: string;
  ordersCount?: number;
  totalSpent?: number;
  orderIds?: string[];
  policyIds?: string[];
  platforms?: string[];
  createdAt: string;
  lastLoginAt: string;
}

export interface AppInstallRecord {
  id: string;
  deviceId: string;
  platform: string;
  isStandalone: boolean;
  customerPhone?: string;
  customerName?: string;
  lastLocationLabel?: string;
  installedAt: string;
  lastOpenedAt: string;
}

export interface VisitorLocationLog {
  id: string;
  deviceId: string;
  customerPhone?: string;
  lat: number;
  lng: number;
  areaLabel: string;
  distanceKm?: number;
  source: 'gps' | 'manual';
  createdAt: string;
}

export interface DailyUpdateMessage {
  id: string;
  title: string;
  message: string;
  k24_10g?: number;
  k22_10g?: number;
  k18_10g?: number;
  createdBy: string;
  createdAt: string;
}

export interface CustomerReportSummary {
  totalDownloads: number;
  standaloneInstalls: number;
  downloadsToday?: number;
  platformBreakdown?: Record<string, number>;
  totalCustomers: number;
  appLoggedInCustomers: number;
  locationSharedCount: number;
  dailySubscribersCount: number;
  totalLocationLogs: number;
}

export interface CustomerReportResponse {
  summary: CustomerReportSummary;
  customers: CustomerProfile[];
  appInstalls: AppInstallRecord[];
  visitorLocations: VisitorLocationLog[];
  dailyUpdates: DailyUpdateMessage[];
}

export interface SavingsScheme {
  id: string;
  name: string;
  monthlyAmount: number;
  months: number;
  benefit: string;
}

export interface SchemeApplication {
  id: string;
  name: string;
  phone: string;
  email: string;
  planName: string;
  message: string;
  phoneVerified?: boolean;
  whatsappDelivered?: boolean;
  ownerWhatsappUrl?: string;
  status: 'new' | 'contacted' | 'enrolled';
  createdAt: string;
}

export interface PolicyLookupItem {
  id: string;
  name: string;
  maskedPhone: string;
  planName: string;
  status: 'new' | 'contacted' | 'enrolled';
  createdAt: string;
}

export interface StorefrontSnapshot {
  products: Product[];
  rates: GoldRates;
  liveRates?: LiveGoldRates;
  settings: ShopSettings;
  schemes: SavingsScheme[];
  dailyUpdates?: DailyUpdateMessage[];
}

export type RealtimeEventType =
  | 'connected'
  | 'product:created'
  | 'product:updated'
  | 'product:deleted'
  | 'order:created'
  | 'order:updated'
  | 'rates:updated'
  | 'rates:tick'
  | 'settings:updated'
  | 'schemes:updated'
  | 'scheme_application:created'
  | 'scheme_application:updated'
  | 'daily_update:created'
  | 'customer:updated'
  | 'app_install:updated'
  | 'location:updated';

export interface RealtimeEvent {
  type: RealtimeEventType;
  payload: unknown;
  timestamp: string;
}

export type AssistantChatRole = 'user' | 'assistant';

export interface AssistantMessage {
  id: string;
  role: AssistantChatRole;
  content: string;
  createdAt: string;
  error?: boolean;
}

export interface AssistantCustomerContext {
  name?: string;
  area?: string;
  distanceKm?: number;
}

