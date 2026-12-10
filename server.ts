import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type {
  AppInstallRecord,
  CustomerProfile,
  CustomerReportSummary,
  DailyUpdateMessage,
  GoldRates,
  JewelleryCategory,
  LiveGoldRates,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  RealtimeEventType,
  SavingsScheme,
  SchemeApplication,
  ShopLocation,
  ShopSettings,
  StaffRole,
  VisitorLocationLog,
} from './src/types.ts';
import { buildBullionCatalog } from './src/data/bullionCatalog.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');

interface InternalSettings extends ShopSettings {
  managerPin: string;
  uploaderPin: string;
}

interface PersistedDatabase {
  sessionSecret: string;
  nextOrderNum: number;
  nextPolicyNum: number;
  rates: GoldRates;
  settings: InternalSettings;
  products: Product[];
  orders: Order[];
  schemes: SavingsScheme[];
  schemeApplications: SchemeApplication[];
  customers: CustomerProfile[];
  appInstalls: AppInstallRecord[];
  visitorLocations: VisitorLocationLog[];
  dailyUpdates: DailyUpdateMessage[];
}

function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function createSeedDatabase(): PersistedDatabase {
  const now = new Date().toISOString();
  return {
    sessionSecret: crypto.randomBytes(32).toString('hex'),
    nextOrderNum: 1043,
    nextPolicyNum: 2,
    rates: {
      k24: 12873,
      k22: 11800,
      k18: 9655,
      updatedLabel: '8 December 2026',
    },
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
      managerPin: '2026',
      uploaderPin: '1998',
    },
    products: [
      {
        id: 'prod-gold-ring-01',
        sku: 'AJ-GR-101',
        name: 'Classic Hammered Gold Band',
        category: 'gold',
        type: 'Gold Ring',
        purity: '22K',
        weightGrams: 6.4,
        price: 84500,
        stock: 8,
        featured: true,
        imageUrl: '/src/assets/images/product_gold_ring_1796748576061.jpg',
        description: 'Hand-forged 22K BIS hallmarked gold band paired with delicate filigree detailing for timeless daily wear.',
        updatedAt: now,
      },
      {
        id: 'prod-diamond-ear-02',
        sku: 'AJ-DE-204',
        name: 'Solitaire Halo Drop Earrings',
        category: 'diamond',
        type: 'Diamond Earrings',
        purity: '18K',
        weightGrams: 5.2,
        price: 118000,
        stock: 5,
        featured: true,
        imageUrl: '/src/assets/images/product_diamond_earrings_1796748574231.jpg',
        description: 'IGI-certified round solitaire diamonds suspended on sleek 18K yellow gold articulated chains.',
        updatedAt: now,
      },
      {
        id: 'prod-gold-neck-03',
        sku: 'AJ-GN-309',
        name: 'Lakshmi Temple Necklace Set',
        category: 'gold',
        type: 'Gold Necklace',
        purity: '22K',
        weightGrams: 42.5,
        price: 548000,
        stock: 3,
        featured: true,
        imageUrl: '/src/assets/images/product_gold_necklace_1796748576544.jpg',
        description: 'Heirloom Nakshi temple craftsmanship in 22K antique-finish gold with freshwater pearl drops and matching jhumkas.',
        updatedAt: now,
      },
      {
        id: 'prod-bridal-set-04',
        sku: 'AJ-BR-412',
        name: 'Royal Polki Bridal Choker',
        category: 'bridal',
        type: 'Bridal Set',
        purity: '22K',
        weightGrams: 68.0,
        price: 895000,
        stock: 2,
        featured: true,
        imageUrl: '/src/assets/images/product_bridal_set_1796748575627.jpg',
        description: 'Signature wedding choker set in 22K gold featuring uncut polki diamonds, Basra-style pearls, and ruby beads.',
        updatedAt: now,
      },
      {
        id: 'prod-bridal-jadau-05',
        sku: 'AJ-BR-418',
        name: 'Heritage Jadau Bridal Ensemble',
        category: 'bridal',
        type: 'Bridal Necklace',
        purity: '22K',
        weightGrams: 54.2,
        price: 715000,
        stock: 2,
        featured: true,
        imageUrl: '/src/assets/images/editorial_bridal_edit_1796748574188.jpg',
        description: 'Meenakari-backed Kundan bridal choker and chandbali jhumkas crafted for heirloom wedding ceremonies.',
        updatedAt: now,
      },
      {
        id: 'prod-silver-anklet-06',
        sku: 'AJ-SL-502',
        name: 'Oxidised Silver Ghungroo Anklet',
        category: 'silver',
        type: 'Silver Payal',
        purity: '925 Silver',
        weightGrams: 28.0,
        price: 4850,
        stock: 14,
        featured: true,
        imageUrl: '',
        description: 'Traditional sterling silver payal finished with soft-chime handcrafted ghungroo bells and secure S-clasp.',
        updatedAt: now,
      },
    ],
    orders: [
      {
        id: 'AJ-1042',
        customerName: 'Ananya Verma',
        customerPhone: '9835211044',
        customerEmail: 'ananya.v@example.com',
        fulfillmentType: 'delivery',
        address: 'Station Road, Near Kali Mandir, Araria 854311',
        paymentMethod: 'cod',
        items: [
          {
            productId: 'prod-diamond-ear-02',
            sku: 'AJ-DE-204',
            name: 'Solitaire Halo Drop Earrings',
            purity: '18K',
            weightGrams: 5.2,
            price: 118000,
            quantity: 1,
            imageUrl: '/src/assets/images/product_diamond_earrings_1796748574231.jpg',
          },
        ],
        subtotal: 118000,
        gstAmount: 3540,
        total: 121540,
        status: 'pending',
        notes: 'Gift box requested for anniversary.',
        createdAt: new Date(Date.now() - 1000 * 60 * 24).toISOString(),
        updatedAt: new Date(Date.now() - 1000 * 60 * 24).toISOString(),
      },
      {
        id: 'AJ-1041',
        customerName: 'Raghavendra Jha',
        customerPhone: '9431088721',
        customerEmail: '',
        fulfillmentType: 'pickup',
        address: 'Store Pickup — Ajay Jewellers Araria',
        paymentMethod: 'pay_at_store',
        items: [
          {
            productId: 'prod-gold-neck-03',
            sku: 'AJ-GN-309',
            name: 'Lakshmi Temple Necklace Set',
            purity: '22K',
            weightGrams: 42.5,
            price: 548000,
            quantity: 1,
            imageUrl: '/src/assets/images/product_gold_necklace_1796748576544.jpg',
          },
        ],
        subtotal: 548000,
        gstAmount: 16440,
        total: 564440,
        status: 'crafting',
        notes: 'Sizing dori adjustment & final hallmark check.',
        createdAt: new Date(Date.now() - 1000 * 60 * 145).toISOString(),
        updatedAt: new Date(Date.now() - 1000 * 60 * 40).toISOString(),
      },
      {
        id: 'AJ-1040',
        customerName: 'Priya Singhania',
        customerPhone: '9934512908',
        customerEmail: 'priya.s@example.com',
        fulfillmentType: 'delivery',
        address: 'College Road, Purnia, Bihar 854301',
        paymentMethod: 'cod',
        items: [
          {
            productId: 'prod-gold-ring-01',
            sku: 'AJ-GR-101',
            name: 'Classic Hammered Gold Band',
            purity: '22K',
            weightGrams: 6.4,
            price: 84500,
            quantity: 1,
            imageUrl: '/src/assets/images/product_gold_ring_1796748576061.jpg',
          },
        ],
        subtotal: 84500,
        gstAmount: 2535,
        total: 87035,
        status: 'completed',
        notes: 'Delivered with BIS HUID certificate.',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 20).toISOString(),
        updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
      },
    ],
    schemes: [
      {
        id: 'scheme-11m',
        name: '11-Month Swarna Plan',
        monthlyAmount: 5000,
        months: 11,
        benefit: 'Up to 100% making charges waived on 22K gold jewellery',
      },
      {
        id: 'scheme-12m',
        name: '12-Month Bridal Reserve',
        monthlyAmount: 10000,
        months: 12,
        benefit: '12th monthly instalment complimentary from Ajay Jewellers',
      },
    ],
    schemeApplications: [
      {
        id: 'AJ POLICY 001',
        name: 'Meera Kumari',
        phone: '9835411220',
        email: 'meera.k@example.com',
        planName: '12-Month Bridal Reserve',
        message: 'Looking to start from next month for daughter wedding.',
        phoneVerified: true,
        status: 'new',
        createdAt: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
      },
    ],
    customers: [],
    appInstalls: [],
    visitorLocations: [],
    dailyUpdates: [
      {
        id: 'daily-seed-001',
        title: 'Today’s Verified Gold Rate & Showroom Update',
        message:
          'Namaste from Ajay Jewellers, Araria! Today’s BIS hallmarked 24K & 22K gold rates are live on our app. Visit Kali Mandir Chowk or reserve 24K minted coins & bridal sets online.',
        k24_10g: 128730,
        k22_10g: 118000,
        k18_10g: 96550,
        createdBy: 'Manager',
        createdAt: now,
      },
    ],
  };
}

ensureDirectories();

let db: PersistedDatabase;
if (fs.existsSync(DATA_FILE)) {
  try {
    db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8')) as PersistedDatabase;
    if (typeof db.nextPolicyNum !== 'number') {
      db.nextPolicyNum = (db.schemeApplications?.length ?? 0) + 1;
    }
    const legacySeed = db.schemeApplications?.find((a) => a.id === 'app-1');
    if (legacySeed) {
      legacySeed.id = 'AJ POLICY 001';
      legacySeed.phoneVerified = true;
    }
    if (db.settings?.phone === '+91 98350 44210') {
      db.settings.phone = '+91 79037 85848';
    }
    if (db.settings?.address === 'Main Road, Chandni Chowk, Araria, Bihar 854311') {
      db.settings.address = 'Kali Mandir Chowk, Near SBI Main Branch, Araria, Bihar 854311';
    }
    if (!Array.isArray(db.customers)) db.customers = [];
    if (!Array.isArray(db.appInstalls)) db.appInstalls = [];
    if (!Array.isArray(db.visitorLocations)) db.visitorLocations = [];
    if (!Array.isArray(db.dailyUpdates) || db.dailyUpdates.length === 0) {
      db.dailyUpdates = [
        {
          id: `daily-${Date.now()}`,
          title: 'Today’s Verified Gold Rate & Showroom Update',
          message:
            'Namaste from Ajay Jewellers, Araria! Today’s BIS hallmarked 24K & 22K gold rates are live on our app. Visit Kali Mandir Chowk or reserve 24K minted coins & bridal sets online.',
          k24_10g: (db.rates?.k24 || 12873) * 10,
          k22_10g: (db.rates?.k22 || 11800) * 10,
          k18_10g: (db.rates?.k18 || 9655) * 10,
          createdBy: 'Manager',
          createdAt: new Date().toISOString(),
        },
      ];
    }
  } catch {
    db = createSeedDatabase();
    fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
  }
} else {
  db = createSeedDatabase();
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
}

function saveDatabase() {
  const tempFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(db, null, 2));
  fs.renameSync(tempFile, DATA_FILE);
}

function sanitizeSettings(settings: InternalSettings): ShopSettings {
  return {
    shopName: settings.shopName,
    banner: settings.banner,
    sinceYear: settings.sinceYear,
    phone: settings.phone,
    email: settings.email,
    whatsapp: settings.whatsapp,
    address: settings.address,
    hours: settings.hours,
    publicAppUrl: settings.publicAppUrl || '',
    shopLocation: settings.shopLocation,
  };
}

function normalizePhone10(raw: unknown): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
}

function syncCustomerFromActivity(params: {
  phone?: string;
  name?: string;
  email?: string;
  address?: string;
  createdAt?: string;
  deviceId?: string;
  isStandalone?: boolean;
}): { customer: CustomerProfile; changed: boolean } | null {
  const phone10 = normalizePhone10(params.phone);
  if (phone10.length !== 10) return null;

  const cleanName = String(params.name ?? '').trim().slice(0, 100);
  const cleanEmail = String(params.email ?? '').trim().slice(0, 140);
  const rawAddress = String(params.address ?? '').trim().slice(0, 300);
  const meaningfulAddress =
    rawAddress && !rawAddress.startsWith('Store Pickup —') ? rawAddress : '';
  const ts = params.createdAt || new Date().toISOString();
  const deviceId = String(params.deviceId ?? '').trim().slice(0, 80);

  let changed = false;
  let customer = db.customers.find((c) => c.phone === phone10);
  if (customer) {
    if (cleanName && (!customer.name || customer.name === 'Valued Customer')) {
      customer.name = cleanName;
      changed = true;
    }
    if (cleanEmail && !customer.email) {
      customer.email = cleanEmail;
      changed = true;
    }
    if (meaningfulAddress && !customer.address) {
      customer.address = meaningfulAddress;
      changed = true;
    }
    if (deviceId && !customer.deviceIds.includes(deviceId)) {
      customer.deviceIds.push(deviceId);
      changed = true;
    }
    if (params.isStandalone && !customer.isStandaloneLogin) {
      customer.isStandaloneLogin = true;
      customer.appDownloaded = true;
      changed = true;
    }
    if (new Date(ts).getTime() > new Date(customer.lastLoginAt).getTime()) {
      customer.lastLoginAt = ts;
      changed = true;
    }
    if (new Date(ts).getTime() < new Date(customer.createdAt).getTime()) {
      customer.createdAt = ts;
      changed = true;
    }
  } else {
    const matchingInstall = deviceId
      ? db.appInstalls.find((i) => i.deviceId === deviceId)
      : db.appInstalls.find((i) => i.customerPhone === phone10);
    customer = {
      id: `cust-${crypto.randomUUID().slice(0, 8)}`,
      phone: phone10,
      name: cleanName || 'Valued Customer',
      email: cleanEmail || undefined,
      address: meaningfulAddress || undefined,
      deviceIds: deviceId ? [deviceId] : matchingInstall ? [matchingInstall.deviceId] : [],
      appDownloaded: Boolean(params.isStandalone || matchingInstall),
      isStandaloneLogin: Boolean(params.isStandalone || matchingInstall?.isStandalone),
      subscribedDailyUpdates: true,
      createdAt: ts,
      lastLoginAt: ts,
    };
    db.customers.unshift(customer);
    changed = true;
  }

  return { customer, changed };
}

function syncExistingRecordsToCustomers() {
  let dirty = false;
  for (const order of db.orders) {
    const res = syncCustomerFromActivity({
      phone: order.customerPhone,
      name: order.customerName,
      email: order.customerEmail,
      address: order.address,
      createdAt: order.createdAt,
    });
    if (res?.changed) dirty = true;
  }
  for (const appItem of db.schemeApplications) {
    const res = syncCustomerFromActivity({
      phone: appItem.phone,
      name: appItem.name,
      email: appItem.email,
      createdAt: appItem.createdAt,
    });
    if (res?.changed) dirty = true;
  }
  for (const inst of db.appInstalls) {
    if (inst.customerPhone) {
      const res = syncCustomerFromActivity({
        phone: inst.customerPhone,
        name: inst.customerName,
        deviceId: inst.deviceId,
        isStandalone: inst.isStandalone,
        createdAt: inst.lastOpenedAt || inst.installedAt,
      });
      if (res?.changed) dirty = true;
    }
  }
  if (dirty) {
    saveDatabase();
  }
}

syncExistingRecordsToCustomers();

function haversineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function parseShopLocation(raw: unknown): ShopLocation | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const lat = Number(obj.lat);
  const lng = Number(obj.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return undefined;
  }
  return {
    placeId: typeof obj.placeId === 'string' ? obj.placeId.trim().slice(0, 200) : undefined,
    name: String(obj.name ?? db.settings.shopName).trim().slice(0, 140) || db.settings.shopName,
    formattedAddress: String(obj.formattedAddress ?? db.settings.address).trim().slice(0, 300),
    lat,
    lng,
    googleMapsUri: typeof obj.googleMapsUri === 'string' ? obj.googleMapsUri.trim().slice(0, 500) : undefined,
    updatedAt: new Date().toISOString(),
  };
}

function buildEnrichedCustomers(): CustomerProfile[] {
  return db.customers
    .map((cust) => {
      const custOrders = db.orders.filter(
        (o) => normalizePhone10(o.customerPhone) === cust.phone
      );
      const custPolicies = db.schemeApplications.filter(
        (a) => normalizePhone10(a.phone) === cust.phone
      );
      const custInstalls = db.appInstalls.filter(
        (i) => i.customerPhone === cust.phone || cust.deviceIds.includes(i.deviceId)
      );

      const latestOrderWithEmail = custOrders.find((o) => Boolean(o.customerEmail?.trim()));
      const latestOrderWithAddr = custOrders.find(
        (o) => Boolean(o.address?.trim()) && !o.address.startsWith('Store Pickup —')
      );
      const latestPolicyWithEmail = custPolicies.find((p) => Boolean(p.email?.trim()));

      const totalSpent = custOrders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + o.total, 0);

      const platforms = Array.from(
        new Set(custInstalls.map((i) => i.platform).filter(Boolean))
      );

      return {
        ...cust,
        email: cust.email || latestOrderWithEmail?.customerEmail || latestPolicyWithEmail?.email || undefined,
        address: cust.address || latestOrderWithAddr?.address || undefined,
        appDownloaded: cust.appDownloaded || custInstalls.length > 0,
        isStandaloneLogin:
          cust.isStandaloneLogin || custInstalls.some((i) => i.isStandalone),
        ordersCount: custOrders.length,
        totalSpent,
        orderIds: custOrders.map((o) => o.id),
        policyIds: custPolicies.map((p) => p.id),
        platforms,
      };
    })
    .sort((a, b) => new Date(b.lastLoginAt).getTime() - new Date(a.lastLoginAt).getTime());
}

function buildCustomerReportSummary(): CustomerReportSummary {
  const totalDownloads = db.appInstalls.length;
  const standaloneInstalls = db.appInstalls.filter((i) => i.isStandalone).length;
  const todayIst = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  let downloadsToday = 0;
  const platformBreakdown: Record<string, number> = {};

  for (const inst of db.appInstalls) {
    const plat = inst.platform || 'Web';
    platformBreakdown[plat] = (platformBreakdown[plat] ?? 0) + 1;
    try {
      const instDate = new Date(inst.installedAt).toLocaleDateString('en-CA', {
        timeZone: 'Asia/Kolkata',
      });
      if (instDate === todayIst) {
        downloadsToday += 1;
      }
    } catch {
      // ignore invalid date
    }
  }

  const totalCustomers = db.customers.length;
  const appLoggedInCustomers = db.customers.filter((c) => c.appDownloaded || c.isStandaloneLogin).length;
  const locationSharedCount = db.customers.filter((c) => Boolean(c.lastLocation)).length;
  const dailySubscribersCount = db.customers.filter((c) => c.subscribedDailyUpdates).length;
  return {
    totalDownloads,
    standaloneInstalls,
    downloadsToday,
    platformBreakdown,
    totalCustomers,
    appLoggedInCustomers,
    locationSharedCount,
    dailySubscribersCount,
    totalLocationLogs: db.visitorLocations.length,
  };
}

function signToken(role: StaffRole): string {
  const payload = Buffer.from(
    JSON.stringify({ role, iat: Date.now() }),
    'utf-8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', db.sessionSecret)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string | undefined): StaffRole | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac('sha256', db.sessionSecret)
    .update(payload)
    .digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      iat?: number;
    };
    if (parsed.role === 'manager' || parsed.role === 'uploader') {
      return parsed.role;
    }
    return null;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  staffRole?: StaffRole;
}

function requireStaff(allowedRoles: StaffRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
    const role = verifyToken(token);
    if (!role || !allowedRoles.includes(role)) {
      res.status(401).json({ error: 'Staff authorization required.' });
      return;
    }
    req.staffRole = role;
    next();
  };
}

// SSE connected clients
const sseClients = new Set<Response>();

function broadcast(type: RealtimeEventType, payload: unknown) {
  const frame = `data: ${JSON.stringify({
    type,
    payload,
    timestamp: new Date().toISOString(),
  })}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(frame);
    } catch {
      sseClients.delete(client);
    }
  }
}

// Authoritative Live Bullion Market Ticker (fluctuates strictly within +-450 INR per 10g around staff base rate)
const MAX_TICKER_SWING_10G = 450;
let marketOffset10g = { k24: 0, k22: 0, k18: 0 };

function buildLiveRates(
  nextOffset: { k24: number; k22: number; k18: number },
  prevOffset: { k24: number; k22: number; k18: number },
  direction: LiveGoldRates['direction']
): LiveGoldRates {
  const k24_10g = Math.max(10, db.rates.k24 * 10 + nextOffset.k24);
  const k22_10g = Math.max(10, db.rates.k22 * 10 + nextOffset.k22);
  const k18_10g = Math.max(10, db.rates.k18 * 10 + nextOffset.k18);

  const net24 = Math.round(nextOffset.k24 / 10);
  const net22 = Math.round(nextOffset.k22 / 10);
  const net18 = Math.round(nextOffset.k18 / 10);

  return {
    k24: Math.max(1, db.rates.k24 + net24),
    k22: Math.max(1, db.rates.k22 + net22),
    k18: Math.max(1, db.rates.k18 + net18),
    k24_10g,
    k22_10g,
    k18_10g,
    updatedLabel: db.rates.updatedLabel,
    updatedAt: db.rates.updatedAt,
    delta24: net24 - Math.round(prevOffset.k24 / 10),
    delta22: net22 - Math.round(prevOffset.k22 / 10),
    delta18: net18 - Math.round(prevOffset.k18 / 10),
    delta24_10g: nextOffset.k24 - prevOffset.k24,
    delta22_10g: nextOffset.k22 - prevOffset.k22,
    delta18_10g: nextOffset.k18 - prevOffset.k18,
    net24,
    net22,
    net18,
    net24_10g: nextOffset.k24,
    net22_10g: nextOffset.k22,
    net18_10g: nextOffset.k18,
    direction,
    tickedAt: new Date().toISOString(),
  };
}

let liveTicker: LiveGoldRates = buildLiveRates(
  { k24: 0, k22: 0, k18: 0 },
  { k24: 0, k22: 0, k18: 0 },
  'flat'
);

function clampSwing(val: number): number {
  return Math.max(-MAX_TICKER_SWING_10G, Math.min(MAX_TICKER_SWING_10G, val));
}

function stepOffset(prev: number, moveUp: boolean, minStep: number, maxStep: number): number {
  const step = minStep + Math.floor(Math.random() * (maxStep - minStep + 1));
  let next = prev + (moveUp ? step : -step);
  if (next > MAX_TICKER_SWING_10G) next = MAX_TICKER_SWING_10G - Math.floor(step / 2);
  if (next < -MAX_TICKER_SWING_10G) next = -MAX_TICKER_SWING_10G + Math.floor(step / 2);
  next = clampSwing(next);
  if (next === prev) {
    next = prev >= 0 ? prev - minStep : prev + minStep;
  }
  return clampSwing(next);
}

function stepGoldMarketTicker(): LiveGoldRates {
  const prev = { ...marketOffset10g };

  // Mean-reverting probability keeps 10g rates oscillating smoothly between -450 and +450
  const upProbability = 0.5 - prev.k22 / (MAX_TICKER_SWING_10G * 2.1);
  let moveUp = Math.random() < upProbability;
  if (prev.k22 >= MAX_TICKER_SWING_10G - 20) moveUp = false;
  if (prev.k22 <= -MAX_TICKER_SWING_10G + 20) moveUp = true;

  const next = {
    k24: stepOffset(prev.k24, moveUp, 40, 135),
    k22: stepOffset(prev.k22, moveUp, 35, 125),
    k18: stepOffset(prev.k18, moveUp, 30, 110),
  };

  marketOffset10g = next;
  liveTicker = buildLiveRates(next, prev, moveUp ? 'up' : 'down');
  return liveTicker;
}

function resetGoldMarketTicker() {
  marketOffset10g = { k24: 0, k22: 0, k18: 0 };
  liveTicker = buildLiveRates(
    { k24: 0, k22: 0, k18: 0 },
    { k24: 0, k22: 0, k18: 0 },
    'flat'
  );
}

// Kick off an initial tick so storefront always starts with live market motion
stepGoldMarketTicker();

const VALID_CATEGORIES = new Set<JewelleryCategory>(['gold', 'diamond', 'silver', 'bridal']);
const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  'pending',
  'confirmed',
  'crafting',
  'ready',
  'completed',
  'cancelled',
]);

async function sendSmsMessage(
  phoneDigits10: string,
  textMessage: string,
  otpCode?: string
): Promise<{ smsDelivered: boolean }> {
  if (phoneDigits10.length !== 10) {
    return { smsDelivered: false };
  }
  const rawFast2SmsKey = process.env.FAST2SMS_API_KEY?.trim() ?? '';
  const fast2smsKey = rawFast2SmsKey
    .replace(/^["']|["']$/g, '')
    .replace(/^Bearer\s+/i, '')
    .trim();
  if (fast2smsKey) {
    const route = process.env.FAST2SMS_ROUTE?.trim() || 'q';
    const payload =
      route === 'otp' && otpCode
        ? { route: 'otp', variables_values: otpCode, numbers: phoneDigits10 }
        : { route: 'q', message: textMessage, language: 'english', numbers: phoneDigits10 };

    const resp = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: fast2smsKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    let data: { return?: boolean; message?: string | string[] } | null = null;
    try {
      data = (await resp.json()) as { return?: boolean; message?: string | string[] };
    } catch {
      data = null;
    }
    if (!resp.ok || data?.return === false) {
      const msg = Array.isArray(data?.message) ? data.message.join(', ') : data?.message;
      throw new Error(msg || 'SMS gateway rejected the request. Check FAST2SMS_API_KEY.');
    }
    return { smsDelivered: true };
  }

  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFrom = process.env.TWILIO_PHONE_NUMBER?.trim();
  if (twilioSid && twilioToken && twilioFrom) {
    const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
    const body = new URLSearchParams({
      To: `+91${phoneDigits10}`,
      From: twilioFrom,
      Body: textMessage,
    });
    const resp = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      }
    );
    if (!resp.ok) {
      throw new Error('Twilio SMS delivery failed. Check Twilio credentials.');
    }
    return { smsDelivered: true };
  }

  return { smsDelivered: false };
}

function sendSmsBestEffort(phone: string, textMessage: string) {
  const digits = phone.replace(/\D/g, '').slice(-10);
  if (digits.length !== 10) return;
  void sendSmsMessage(digits, textMessage).catch(() => {});
}

function normalizeWhatsAppDigits(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

async function sendWhatsAppMessage(
  recipientPhone: string,
  messageText: string
): Promise<{ whatsappDelivered: boolean }> {
  const toDigits = normalizeWhatsAppDigits(recipientPhone);
  if (toDigits.length < 11) {
    return { whatsappDelivered: false };
  }

  // Option 1: Meta WhatsApp Cloud API
  const waToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (waToken && waPhoneId) {
    const resp = await fetch(`https://graph.facebook.com/v21.0/${waPhoneId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${waToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: toDigits,
        type: 'text',
        text: { body: messageText },
      }),
    });
    if (!resp.ok) {
      throw new Error('WhatsApp Cloud API delivery failed.');
    }
    return { whatsappDelivered: true };
  }

  // Option 2: Twilio WhatsApp API
  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioWaFrom = process.env.TWILIO_WHATSAPP_FROM?.trim();
  if (twilioSid && twilioToken && twilioWaFrom) {
    const fromVal = twilioWaFrom.startsWith('whatsapp:')
      ? twilioWaFrom
      : `whatsapp:${twilioWaFrom.startsWith('+') ? twilioWaFrom : `+${twilioWaFrom}`}`;
    const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
    const body = new URLSearchParams({
      To: `whatsapp:+${toDigits}`,
      From: fromVal,
      Body: messageText,
    });
    const resp = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      }
    );
    if (!resp.ok) {
      throw new Error('Twilio WhatsApp delivery failed.');
    }
    return { whatsappDelivered: true };
  }

  return { whatsappDelivered: false };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));

  // Real-time Server-Sent Events stream
  app.get('/api/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    res.write(
      `data: ${JSON.stringify({
        type: 'connected',
        payload: {
          ok: true,
          rates: db.rates,
          liveRates: liveTicker,
          settings: sanitizeSettings(db.settings),
          dailyUpdates: db.dailyUpdates.slice(0, 20),
        },
        timestamp: new Date().toISOString(),
      })}\n\n`
    );

    sseClients.add(res);
    const keepAlive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 15000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  // Public Storefront Snapshot (never serve stale HTTP cache)
  app.get('/api/storefront', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.json({
      products: db.products,
      rates: db.rates,
      liveRates: liveTicker,
      settings: sanitizeSettings(db.settings),
      schemes: db.schemes,
      dailyUpdates: db.dailyUpdates.slice(0, 20),
    });
  });

  // Dedicated Live Gold Rates Endpoint (fast foreground / phone app sync)
  app.get('/api/rates', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.json({
      ...db.rates,
      liveRates: liveTicker,
    });
  });

  // Staff PIN Login & Session Check
  app.post('/api/auth/login', (req, res) => {
    const pin = String(req.body?.pin ?? '').trim();
    if (!pin) {
      res.status(400).json({ error: 'Please enter your PIN.' });
      return;
    }
    let role: StaffRole | null = null;
    if (pin === db.settings.managerPin) {
      role = 'manager';
    } else if (pin === db.settings.uploaderPin) {
      role = 'uploader';
    }
    if (!role) {
      res.status(401).json({ error: 'Incorrect PIN. Please check and try again.' });
      return;
    }
    const token = signToken(role);
    res.json({ token, role });
  });

  app.get('/api/auth/session', (req, res) => {
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
    const role = verifyToken(token);
    if (!role) {
      res.status(401).json({ error: 'Session expired or invalid.' });
      return;
    }
    res.json({ role });
  });

  // Direct Image File Upload (Uploader & Manager)
  app.post('/api/upload', requireStaff(['uploader', 'manager']), (req, res) => {
    const dataUrl = String(req.body?.dataUrl ?? '');
    const rawName = String(req.body?.filename ?? 'jewellery').replace(/[^a-zA-Z0-9_-]/g, '-');
    const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Please upload a valid JPG, PNG, or WEBP image.' });
      return;
    }
    const mime = match[1].toLowerCase();
    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.byteLength > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'Image size must be 5 MB or smaller.' });
      return;
    }
    const safeBase = (rawName || 'jewellery').slice(0, 32).toLowerCase();
    const outName = `${safeBase}-${Date.now()}.${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, outName), buffer);
    res.status(201).json({ url: `/uploads/${outName}` });
  });

  // Create Product (Uploader & Manager)
  app.post('/api/products', requireStaff(['uploader', 'manager']), (req, res) => {
    const body = req.body ?? {};
    const name = String(body.name ?? '').trim();
    const categoryRaw = String(body.category ?? 'gold').toLowerCase() as JewelleryCategory;
    const category: JewelleryCategory = VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : 'gold';
    const type = String(body.type ?? '').trim() || 'Fine Jewellery';
    const purity = String(body.purity ?? '22K').trim();
    const weightGrams = Math.max(0, Number(body.weightGrams) || 0);
    const price = Math.max(0, Math.round(Number(body.price) || 0));
    const stock = Math.max(0, Math.floor(Number(body.stock) || 0));
    const sku =
      String(body.sku ?? '').trim() ||
      `AJ-${category.slice(0, 2).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
    const imageUrl = String(body.imageUrl ?? '').trim();
    const description = String(body.description ?? '').trim();
    const featured = Boolean(body.featured ?? true);

    if (!name || price <= 0) {
      res.status(400).json({ error: 'Product name and a positive price are required.' });
      return;
    }

    const product: Product = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      sku,
      name,
      category,
      type,
      purity,
      weightGrams,
      price,
      stock,
      featured,
      imageUrl,
      description,
      updatedAt: new Date().toISOString(),
    };

    db.products.unshift(product);
    saveDatabase();
    broadcast('product:created', product);
    res.status(201).json(product);
  });

  // Update Product (Uploader & Manager)
  app.patch('/api/products/:id', requireStaff(['uploader', 'manager']), (req, res) => {
    const idx = db.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const existing = db.products[idx];
    const body = req.body ?? {};
    const categoryRaw = body.category !== undefined ? String(body.category).toLowerCase() : existing.category;
    const category: JewelleryCategory = VALID_CATEGORIES.has(categoryRaw as JewelleryCategory)
      ? (categoryRaw as JewelleryCategory)
      : existing.category;

    const updated: Product = {
      ...existing,
      sku: body.sku !== undefined ? String(body.sku).trim() || existing.sku : existing.sku,
      name: body.name !== undefined ? String(body.name).trim() || existing.name : existing.name,
      category,
      type: body.type !== undefined ? String(body.type).trim() || existing.type : existing.type,
      purity: body.purity !== undefined ? String(body.purity).trim() || existing.purity : existing.purity,
      weightGrams:
        body.weightGrams !== undefined ? Math.max(0, Number(body.weightGrams) || 0) : existing.weightGrams,
      price: body.price !== undefined ? Math.max(0, Math.round(Number(body.price) || 0)) : existing.price,
      stock: body.stock !== undefined ? Math.max(0, Math.floor(Number(body.stock) || 0)) : existing.stock,
      featured: body.featured !== undefined ? Boolean(body.featured) : existing.featured,
      imageUrl: body.imageUrl !== undefined ? String(body.imageUrl).trim() : existing.imageUrl,
      description: body.description !== undefined ? String(body.description).trim() : existing.description,
      updatedAt: new Date().toISOString(),
    };

    db.products[idx] = updated;
    saveDatabase();
    broadcast('product:updated', updated);
    res.json(updated);
  });

  // Delete Product (Manager only)
  app.delete('/api/products/:id', requireStaff(['manager']), (req, res) => {
    const idx = db.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const [removed] = db.products.splice(idx, 1);
    saveDatabase();
    broadcast('product:deleted', { id: removed.id });
    res.json({ ok: true, id: removed.id });
  });

  // Customer Checkout -> Place Order
  app.post('/api/orders', (req, res) => {
    const body = req.body ?? {};
    const customerName = String(body.customerName ?? '').trim();
    const customerPhone = String(body.customerPhone ?? '').trim();
    const customerEmail = String(body.customerEmail ?? '').trim();
    const fulfillmentType = body.fulfillmentType === 'pickup' ? 'pickup' : 'delivery';
    const paymentMethod = body.paymentMethod === 'pay_at_store' ? 'pay_at_store' : 'cod';
    const address =
      fulfillmentType === 'pickup'
        ? `Store Pickup — ${db.settings.shopName}`
        : String(body.address ?? '').trim();
    const notes = String(body.notes ?? '').trim();
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!customerName || customerPhone.replace(/\D/g, '').length < 10) {
      res.status(400).json({ error: 'Please enter a valid full name and 10-digit mobile number.' });
      return;
    }
    if (fulfillmentType === 'delivery' && address.length < 6) {
      res.status(400).json({ error: 'Please enter your complete delivery address.' });
      return;
    }
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Your shopping bag is empty.' });
      return;
    }

    const orderItems: OrderItem[] = [];
    const updatedProducts: Product[] = [];
    const bullionMap = new Map(
      buildBullionCatalog(liveTicker).map((entry) => [entry.product.id, entry.product])
    );

    for (const entry of rawItems) {
      const productId = String(entry?.productId ?? '');
      const qty = Math.max(1, Math.floor(Number(entry?.quantity) || 1));
      const catalogProduct = db.products.find((p) => p.id === productId);
      const product = catalogProduct ?? bullionMap.get(productId);
      if (!product) {
        res.status(400).json({ error: 'One or more selected items are no longer available.' });
        return;
      }
      if (catalogProduct && catalogProduct.stock < qty) {
        res.status(409).json({
          error: `Only ${catalogProduct.stock} unit(s) available for ${catalogProduct.name}.`,
        });
        return;
      }
      orderItems.push({
        productId: product.id,
        sku: product.sku,
        name: product.name,
        purity: product.purity,
        weightGrams: product.weightGrams,
        price: product.price,
        quantity: qty,
        imageUrl: product.imageUrl,
      });
    }

    // Deduct stock atomically once all checks pass
    const now = new Date().toISOString();
    for (const item of orderItems) {
      const product = db.products.find((p) => p.id === item.productId);
      if (product) {
        product.stock = Math.max(0, product.stock - item.quantity);
        product.updatedAt = now;
        updatedProducts.push(product);
      }
    }

    const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const gstAmount = Math.round(subtotal * 0.03);
    const total = subtotal + gstAmount;
    const orderId = `AJ-${db.nextOrderNum++}`;

    const order: Order = {
      id: orderId,
      customerName,
      customerPhone,
      customerEmail,
      fulfillmentType,
      address,
      paymentMethod,
      items: orderItems,
      subtotal,
      gstAmount,
      total,
      status: 'pending',
      notes,
      createdAt: now,
      updatedAt: now,
    };

    db.orders.unshift(order);
    const syncedCustomer = syncCustomerFromActivity({
      phone: order.customerPhone,
      name: order.customerName,
      email: order.customerEmail,
      address: order.address,
      createdAt: order.createdAt,
    });
    saveDatabase();

    for (const prod of updatedProducts) {
      broadcast('product:updated', prod);
    }
    broadcast('order:created', order);
    if (syncedCustomer) {
      broadcast('customer:updated', {
        customer: syncedCustomer.customer,
        summary: buildCustomerReportSummary(),
      });
    }
    sendSmsBestEffort(
      order.customerPhone,
      `${db.settings.shopName}: Order ${order.id} for Rs.${order.total.toLocaleString('en-IN')} received. Track live on our website.`
    );
    res.status(201).json(order);
  });

  // Customer Live Order Lookup (by Order ID or 10-digit Phone)
  app.get('/api/orders/track', (req, res) => {
    const q = String(req.query.q ?? '').trim();
    if (!q) {
      res.status(400).json({ error: 'Enter an Order ID (e.g. AJ-1042) or mobile number.' });
      return;
    }
    const qUpper = q.toUpperCase();
    const qDigits = q.replace(/\D/g, '');
    const matches = db.orders.filter((order) => {
      if (order.id.toUpperCase() === qUpper) return true;
      if (qDigits.length >= 6 && order.customerPhone.replace(/\D/g, '').endsWith(qDigits.slice(-10))) {
        return true;
      }
      return false;
    });
    res.json({ orders: matches });
  });

  // Manager: List All Orders
  app.get('/api/admin/orders', requireStaff(['manager']), (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.json({ orders: db.orders });
  });

  // Manager: Update Order Status & Notes
  app.patch('/api/orders/:id', requireStaff(['manager']), (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    const rawId = decodeURIComponent(String(req.params.id ?? '')).trim();
    const order =
      db.orders.find((o) => o.id === rawId) ??
      db.orders.find((o) => o.id.toUpperCase() === rawId.toUpperCase());
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const nextStatus = req.body?.status as OrderStatus | undefined;
    const notes = req.body?.notes;

    const previousStatus = order.status;
    if (nextStatus !== undefined) {
      if (!VALID_ORDER_STATUSES.has(nextStatus)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }
      const wasCancelled = order.status === 'cancelled';
      const becomingCancelled = nextStatus === 'cancelled';

      if (!wasCancelled && becomingCancelled) {
        // Restore reserved stock when an order is cancelled
        const now = new Date().toISOString();
        for (const item of order.items) {
          const prod = db.products.find((p) => p.id === item.productId);
          if (prod) {
            prod.stock += item.quantity;
            prod.updatedAt = now;
            broadcast('product:updated', prod);
          }
        }
      } else if (wasCancelled && !becomingCancelled) {
        // Re-deduct stock if manager re-opens a cancelled order
        const now = new Date().toISOString();
        for (const item of order.items) {
          const prod = db.products.find((p) => p.id === item.productId);
          if (prod) {
            prod.stock = Math.max(0, prod.stock - item.quantity);
            prod.updatedAt = now;
            broadcast('product:updated', prod);
          }
        }
      }
      order.status = nextStatus;
    }

    if (notes !== undefined) {
      order.notes = String(notes).trim();
    }
    order.updatedAt = new Date().toISOString();
    saveDatabase();
    broadcast('order:updated', order);
    if (nextStatus !== undefined && nextStatus !== previousStatus) {
      sendSmsBestEffort(
        order.customerPhone,
        `${db.settings.shopName}: Order ${order.id} status updated to ${order.status.toUpperCase()}.`
      );
    }
    res.json(order);
  });

  // Manager: Update Gold Rates
  app.put('/api/rates', requireStaff(['manager']), (req, res) => {
    const body = req.body ?? {};
    const k24 = Math.max(0, Math.round(Number(body.k24) || 0));
    const k22 = Math.max(0, Math.round(Number(body.k22) || 0));
    const k18 = Math.max(0, Math.round(Number(body.k18) || 0));
    const updatedLabel = String(body.updatedLabel ?? '').trim() || db.rates.updatedLabel;

    if (!k24 || !k22 || !k18) {
      res.status(400).json({ error: 'All three gold rates (24K, 22K, 18K) are required.' });
      return;
    }
    db.rates = {
      k24,
      k22,
      k18,
      updatedLabel,
      updatedAt: new Date().toISOString(),
    };
    resetGoldMarketTicker();
    saveDatabase();
    broadcast('rates:updated', { rates: db.rates, liveRates: liveTicker });
    res.json({ ...db.rates, liveRates: liveTicker });
  });

  // Manager: Get Settings (never expose raw staff PINs)
  app.get('/api/admin/settings', requireStaff(['manager']), (_req, res) => {
    res.json(sanitizeSettings(db.settings));
  });

  // Manager: Update Shop Settings & Optional Staff PINs
  app.put('/api/settings', requireStaff(['manager']), (req, res) => {
    const body = req.body ?? {};
    const nextManagerPin =
      body.managerPin !== undefined && String(body.managerPin).trim() !== ''
        ? String(body.managerPin).trim()
        : db.settings.managerPin;
    const nextUploaderPin =
      body.uploaderPin !== undefined && String(body.uploaderPin).trim() !== ''
        ? String(body.uploaderPin).trim()
        : db.settings.uploaderPin;

    if (nextManagerPin.length < 4 || nextUploaderPin.length < 4) {
      res.status(400).json({ error: 'Staff PINs must be at least 4 characters.' });
      return;
    }
    if (nextManagerPin === nextUploaderPin) {
      res.status(400).json({ error: 'Manager PIN and Uploader PIN must be different.' });
      return;
    }

    let nextPublicAppUrl = db.settings.publicAppUrl || '';
    if (body.publicAppUrl !== undefined) {
      const rawUrl = String(body.publicAppUrl ?? '').trim();
      if (!rawUrl) {
        nextPublicAppUrl = '';
      } else {
        try {
          const parsed = new URL(rawUrl);
          if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            res.status(400).json({ error: 'Public App URL must begin with https:// or http://.' });
            return;
          }
          nextPublicAppUrl = `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
        } catch {
          res.status(400).json({
            error: 'Please enter a valid Public App URL (for example, https://ajayjewellers.in).',
          });
          return;
        }
      }
    }

    const nextShopLocation =
      body.shopLocation !== undefined
        ? parseShopLocation(body.shopLocation) ?? db.settings.shopLocation
        : db.settings.shopLocation;

    db.settings = {
      shopName: String(body.shopName ?? db.settings.shopName).trim() || db.settings.shopName,
      banner: String(body.banner ?? db.settings.banner).trim(),
      sinceYear: String(body.sinceYear ?? db.settings.sinceYear).trim() || db.settings.sinceYear,
      phone: String(body.phone ?? db.settings.phone).trim(),
      email: String(body.email ?? db.settings.email).trim(),
      whatsapp: String(body.whatsapp ?? db.settings.whatsapp).replace(/\D/g, ''),
      address: String(body.address ?? db.settings.address).trim(),
      hours: String(body.hours ?? db.settings.hours).trim(),
      publicAppUrl: nextPublicAppUrl,
      shopLocation: nextShopLocation,
      managerPin: nextManagerPin,
      uploaderPin: nextUploaderPin,
    };
    saveDatabase();
    const safe = sanitizeSettings(db.settings);
    broadcast('settings:updated', safe);
    res.json(safe);
  });

  // Manager: Save Confirmed Google Maps Shop Pin
  app.put('/api/settings/location', requireStaff(['manager']), (req, res) => {
    const parsed = parseShopLocation(req.body);
    if (!parsed) {
      res.status(400).json({ error: 'Valid shop latitude, longitude, and address are required.' });
      return;
    }
    db.settings.shopLocation = parsed;
    if (typeof req.body?.updateShowroomAddress === 'boolean' && req.body.updateShowroomAddress && parsed.formattedAddress) {
      db.settings.address = parsed.formattedAddress;
    }
    saveDatabase();
    const safe = sanitizeSettings(db.settings);
    broadcast('settings:updated', safe);
    res.json(safe);
  });

  // Manager: Update Gold Savings Schemes
  app.put('/api/schemes', requireStaff(['manager']), (req, res) => {
    const list = Array.isArray(req.body?.schemes) ? req.body.schemes : null;
    if (!list) {
      res.status(400).json({ error: 'Invalid schemes list.' });
      return;
    }
    const cleaned: SavingsScheme[] = list
      .filter((s: Partial<SavingsScheme>) => String(s?.name ?? '').trim())
      .map((s: Partial<SavingsScheme>, index: number) => ({
        id: String(s.id ?? '').trim() || `scheme-${Date.now()}-${index}`,
        name: String(s.name ?? '').trim(),
        monthlyAmount: Math.max(0, Math.round(Number(s.monthlyAmount) || 0)),
        months: Math.max(1, Math.floor(Number(s.months) || 11)),
        benefit: String(s.benefit ?? '').trim(),
      }));

    db.schemes = cleaned;
    saveDatabase();
    broadcast('schemes:updated', db.schemes);
    res.json({ schemes: db.schemes });
  });

  // Customer Direct Gold Savings Policy Registration (No OTP)
  app.post('/api/schemes/apply', async (req, res) => {
    const body = req.body ?? {};
    const name = String(body.name ?? '').trim();
    const phone = String(body.phone ?? '').trim();
    const email = String(body.email ?? '').trim();
    const planName = String(body.planName ?? '').trim();
    const message = String(body.message ?? '').trim();

    const digits = phone.replace(/\D/g, '');
    const phone10 = digits.slice(-10);
    if (!name || phone10.length !== 10 || !planName) {
      res.status(400).json({ error: 'Name, a valid 10-digit mobile number, and plan are required.' });
      return;
    }

    const policyNum = db.nextPolicyNum ?? db.schemeApplications.length + 1;
    db.nextPolicyNum = policyNum + 1;
    const policyId = `AJ POLICY ${String(policyNum).padStart(3, '0')}`;
    const application: SchemeApplication = {
      id: policyId,
      name,
      phone,
      email,
      planName,
      message,
      status: 'new',
      createdAt: new Date().toISOString(),
    };

    db.schemeApplications.unshift(application);
    const syncedCustomer = syncCustomerFromActivity({
      phone: application.phone,
      name: application.name,
      email: application.email,
      createdAt: application.createdAt,
    });
    saveDatabase();
    broadcast('scheme_application:created', application);
    if (syncedCustomer) {
      broadcast('customer:updated', {
        customer: syncedCustomer.customer,
        summary: buildCustomerReportSummary(),
      });
    }

    sendSmsBestEffort(
      application.phone,
      `${db.settings.shopName}: Your Gold Savings Policy ${policyId} (${application.planName}) is registered.`
    );

    const ownerWaDigits = normalizeWhatsAppDigits(db.settings.whatsapp || '917903785848');
    const ownerWaMessage = [
      `*${db.settings.shopName} — New Gold Savings Policy*`,
      `Policy Code: ${policyId}`,
      `Customer: ${application.name}`,
      `Mobile: ${application.phone}`,
      application.email ? `Email: ${application.email}` : '',
      `Plan: ${application.planName}`,
      application.message ? `Note: ${application.message}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    let whatsappDelivered = false;
    try {
      const waResult = await sendWhatsAppMessage(ownerWaDigits, ownerWaMessage);
      whatsappDelivered = waResult.whatsappDelivered;
    } catch {
      whatsappDelivered = false;
    }

    const ownerWhatsappUrl = ownerWaDigits
      ? `https://wa.me/${ownerWaDigits}?text=${encodeURIComponent(ownerWaMessage)}`
      : undefined;

    res.status(201).json({
      ...application,
      whatsappDelivered,
      ownerWhatsappUrl,
    });
  });

  // Customer Policy Status Lookup (by AJ POLICY code or exact 10-digit mobile number)
  app.get('/api/schemes/lookup', (req, res) => {
    const q = String(req.query.q ?? '').trim();
    const qUpper = q.toUpperCase().replace(/\s+/g, ' ');
    const qDigits = q.replace(/\D/g, '');
    const isCodeQuery = qUpper.startsWith('AJ POLICY') && qUpper.length >= 11;
    const isPhoneQuery = qDigits.length >= 10;

    if (!q || (!isCodeQuery && !isPhoneQuery)) {
      res.status(400).json({
        error: 'Enter an AJ POLICY code (e.g. AJ POLICY 001) or your 10-digit mobile number.',
      });
      return;
    }

    const phoneTarget = qDigits.slice(-10);
    const matches = db.schemeApplications
      .filter((item) => {
        if (item.id.toUpperCase() === qUpper) return true;
        if (isPhoneQuery && item.phone.replace(/\D/g, '').slice(-10) === phoneTarget) {
          return true;
        }
        return false;
      })
      .map((item) => {
        const itemDigits = item.phone.replace(/\D/g, '').slice(-10);
        return {
          id: item.id,
          name: item.name,
          maskedPhone: itemDigits.length >= 4 ? `••••••${itemDigits.slice(-4)}` : '••••',
          planName: item.planName,
          status: item.status,
          createdAt: item.createdAt,
        };
      });

    res.json({ policies: matches });
  });

  // Manager: List & Update Scheme Applications
  app.get('/api/admin/scheme-applications', requireStaff(['manager']), (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.json({ applications: db.schemeApplications });
  });

  app.patch('/api/admin/scheme-applications/:id', requireStaff(['manager']), (req, res) => {
    const appItem = db.schemeApplications.find((a) => a.id === req.params.id);
    if (!appItem) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    const status = req.body?.status;
    if (status === 'new' || status === 'contacted' || status === 'enrolled') {
      appItem.status = status;
      saveDatabase();
      broadcast('scheme_application:updated', appItem);
    }
    res.json(appItem);
  });

  // Track Downloaded / Installed App Devices (PWA standalone or appinstalled)
  app.post('/api/app-installs', (req, res) => {
    const body = req.body ?? {};
    const deviceId = String(body.deviceId ?? '').trim().slice(0, 80);
    if (!deviceId) {
      res.status(400).json({ error: 'deviceId is required.' });
      return;
    }
    const platform = String(body.platform ?? 'web').trim().slice(0, 60) || 'web';
    const isStandalone = Boolean(body.isStandalone);
    const phone10 = normalizePhone10(body.customerPhone);
    const customerName = String(body.customerName ?? '').trim().slice(0, 100);
    const now = new Date().toISOString();

    let record = db.appInstalls.find((i) => i.deviceId === deviceId);
    if (record) {
      record.platform = platform || record.platform;
      record.isStandalone = record.isStandalone || isStandalone;
      record.lastOpenedAt = now;
      if (phone10) record.customerPhone = phone10;
      if (customerName) record.customerName = customerName;
    } else {
      record = {
        id: `inst-${crypto.randomUUID().slice(0, 8)}`,
        deviceId,
        platform,
        isStandalone,
        customerPhone: phone10 || undefined,
        customerName: customerName || undefined,
        installedAt: now,
        lastOpenedAt: now,
      };
      db.appInstalls.unshift(record);
    }

    if (phone10) {
      const cust = db.customers.find((c) => c.phone === phone10);
      if (cust) {
        cust.appDownloaded = true;
        if (isStandalone) cust.isStandaloneLogin = true;
        if (!cust.deviceIds.includes(deviceId)) cust.deviceIds.push(deviceId);
        if (!record.customerName && cust.name) record.customerName = cust.name;
        if (cust.lastLocation?.areaLabel) record.lastLocationLabel = cust.lastLocation.areaLabel;
      }
    }

    saveDatabase();
    broadcast('app_install:updated', {
      summary: buildCustomerReportSummary(),
      record,
    });
    res.status(201).json({ ok: true, totalDownloads: db.appInstalls.length });
  });

  // Record Customer / Visitor Location (GPS or Manual)
  app.post('/api/customers/location', (req, res) => {
    const body = req.body ?? {};
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
      return;
    }
    const deviceId = String(body.deviceId ?? '').trim().slice(0, 80) || 'web-visitor';
    const phone10 = normalizePhone10(body.customerPhone);
    const areaLabel =
      String(body.areaLabel ?? '').trim().slice(0, 180) ||
      `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    const accuracyMeters = Number.isFinite(Number(body.accuracyMeters))
      ? Math.round(Number(body.accuracyMeters))
      : undefined;
    const source = body.source === 'manual' ? 'manual' : 'gps';
    const now = new Date().toISOString();

    const shopLoc = db.settings.shopLocation;
    const distanceKm = shopLoc
      ? haversineDistanceKm(lat, lng, shopLoc.lat, shopLoc.lng)
      : undefined;

    const latestForDevice = db.visitorLocations.find((v) => v.deviceId === deviceId);
    const shouldReuse =
      latestForDevice &&
      Date.now() - new Date(latestForDevice.createdAt).getTime() < 5 * 60 * 1000 &&
      haversineDistanceKm(latestForDevice.lat, latestForDevice.lng, lat, lng) < 0.2;

    let logEntry: VisitorLocationLog;
    if (shouldReuse && latestForDevice) {
      latestForDevice.lat = lat;
      latestForDevice.lng = lng;
      latestForDevice.areaLabel = areaLabel;
      latestForDevice.distanceKm = distanceKm;
      if (phone10) latestForDevice.customerPhone = phone10;
      latestForDevice.createdAt = now;
      logEntry = latestForDevice;
    } else {
      logEntry = {
        id: `loc-${crypto.randomUUID().slice(0, 8)}`,
        deviceId,
        customerPhone: phone10 || undefined,
        lat,
        lng,
        areaLabel,
        distanceKm,
        source,
        createdAt: now,
      };
      db.visitorLocations.unshift(logEntry);
      if (db.visitorLocations.length > 300) {
        db.visitorLocations = db.visitorLocations.slice(0, 300);
      }
    }

    const installRec = db.appInstalls.find((i) => i.deviceId === deviceId);
    if (installRec) {
      installRec.lastLocationLabel = areaLabel;
      installRec.lastOpenedAt = now;
      if (phone10) installRec.customerPhone = phone10;
    }

    if (phone10) {
      const customer = db.customers.find((c) => c.phone === phone10);
      if (customer) {
        customer.lastLocation = {
          lat,
          lng,
          areaLabel,
          accuracyMeters,
          distanceKm,
          source,
          updatedAt: now,
        };
      }
    }

    saveDatabase();
    broadcast('location:updated', {
      log: logEntry,
      summary: buildCustomerReportSummary(),
    });
    res.status(201).json({
      ok: true,
      areaLabel,
      distanceKm,
      updatedAt: now,
    });
  });

  // Customer Mobile Number Login (Website or Downloaded App)
  app.post('/api/customers/login', (req, res) => {
    const body = req.body ?? {};
    const phone10 = normalizePhone10(body.phone);
    if (phone10.length !== 10) {
      res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
      return;
    }
    const rawName = String(body.name ?? '').trim().slice(0, 100);
    const deviceId = String(body.deviceId ?? '').trim().slice(0, 80);
    const isStandalone = Boolean(body.isStandalone);
    const subscribedDailyUpdates =
      body.subscribedDailyUpdates === undefined ? true : Boolean(body.subscribedDailyUpdates);
    const now = new Date().toISOString();

    let locInfo: CustomerProfile['lastLocation'] | undefined;
    if (body.location && typeof body.location === 'object') {
      const lat = Number(body.location.lat);
      const lng = Number(body.location.lng);
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        const shopLoc = db.settings.shopLocation;
        locInfo = {
          lat,
          lng,
          areaLabel: String(body.location.areaLabel ?? `${lat.toFixed(4)}, ${lng.toFixed(4)}`).trim(),
          accuracyMeters: Number.isFinite(Number(body.location.accuracyMeters))
            ? Math.round(Number(body.location.accuracyMeters))
            : undefined,
          distanceKm: shopLoc ? haversineDistanceKm(lat, lng, shopLoc.lat, shopLoc.lng) : undefined,
          source: body.location.source === 'manual' ? 'manual' : 'gps',
          updatedAt: now,
        };
      }
    } else if (deviceId) {
      const latestLoc = db.visitorLocations.find((v) => v.deviceId === deviceId);
      if (latestLoc) {
        latestLoc.customerPhone = phone10;
        locInfo = {
          lat: latestLoc.lat,
          lng: latestLoc.lng,
          areaLabel: latestLoc.areaLabel,
          distanceKm: latestLoc.distanceKm,
          source: latestLoc.source,
          updatedAt: latestLoc.createdAt,
        };
      }
    }

    const existingInstall = deviceId
      ? db.appInstalls.find((i) => i.deviceId === deviceId)
      : undefined;

    const cleanEmail = String(body.email ?? '').trim().slice(0, 140);
    const cleanAddress = String(body.address ?? '').trim().slice(0, 300);

    let customer = db.customers.find((c) => c.phone === phone10);
    if (customer) {
      if (rawName) customer.name = rawName;
      if (cleanEmail) customer.email = cleanEmail;
      if (cleanAddress) customer.address = cleanAddress;
      if (deviceId && !customer.deviceIds.includes(deviceId)) {
        customer.deviceIds.push(deviceId);
      }
      if (isStandalone || existingInstall) {
        customer.appDownloaded = true;
      }
      if (isStandalone) {
        customer.isStandaloneLogin = true;
      }
      if (locInfo) {
        customer.lastLocation = locInfo;
      }
      if (body.subscribedDailyUpdates !== undefined) {
        customer.subscribedDailyUpdates = subscribedDailyUpdates;
      }
      customer.lastLoginAt = now;
    } else {
      customer = {
        id: `cust-${crypto.randomUUID().slice(0, 8)}`,
        phone: phone10,
        name: rawName || 'Valued Customer',
        email: cleanEmail || undefined,
        address: cleanAddress || undefined,
        deviceIds: deviceId ? [deviceId] : [],
        appDownloaded: Boolean(isStandalone || existingInstall),
        isStandaloneLogin: isStandalone,
        lastLocation: locInfo,
        subscribedDailyUpdates,
        createdAt: now,
        lastLoginAt: now,
      };
      db.customers.unshift(customer);
    }

    if (existingInstall) {
      existingInstall.customerPhone = customer.phone;
      existingInstall.customerName = customer.name;
      existingInstall.lastOpenedAt = now;
      if (customer.lastLocation?.areaLabel) {
        existingInstall.lastLocationLabel = customer.lastLocation.areaLabel;
      }
    }

    saveDatabase();
    broadcast('customer:updated', {
      customer,
      summary: buildCustomerReportSummary(),
    });
    res.status(200).json({
      customer,
      dailyUpdates: db.dailyUpdates.slice(0, 20),
    });
  });

  // Update Customer Daily Update Subscription or Read Receipt
  app.post('/api/customers/preferences', (req, res) => {
    const body = req.body ?? {};
    const phone10 = normalizePhone10(body.phone);
    if (phone10.length !== 10) {
      res.status(400).json({ error: 'Valid 10-digit mobile number is required.' });
      return;
    }
    const customer = db.customers.find((c) => c.phone === phone10);
    if (!customer) {
      res.status(404).json({ error: 'Customer profile not found.' });
      return;
    }
    if (body.subscribedDailyUpdates !== undefined) {
      customer.subscribedDailyUpdates = Boolean(body.subscribedDailyUpdates);
    }
    if (typeof body.lastSeenUpdateId === 'string' && body.lastSeenUpdateId.trim()) {
      customer.lastSeenUpdateId = body.lastSeenUpdateId.trim().slice(0, 80);
    }
    saveDatabase();
    res.json({ customer });
  });

  // Public Daily Updates Feed (for Storefront & Downloaded Customer App)
  app.get('/api/daily-updates', (_req, res) => {
    res.json({ updates: db.dailyUpdates.slice(0, 20) });
  });

  // Manager: Broadcast a Daily Update Message to All Logged-In Customers & Apps
  app.post('/api/admin/daily-updates', requireStaff(['manager']), (req, res) => {
    const body = req.body ?? {};
    const title = String(body.title ?? '').trim().slice(0, 140) || 'Today’s Ajay Jewellers Update';
    const message = String(body.message ?? '').trim().slice(0, 1000);
    if (!message) {
      res.status(400).json({ error: 'Please write a daily update message to broadcast.' });
      return;
    }
    const includeRates = body.includeRates !== false;
    const item: DailyUpdateMessage = {
      id: `daily-${Date.now()}`,
      title,
      message,
      k24_10g: includeRates ? liveTicker.k24_10g ?? db.rates.k24 * 10 : undefined,
      k22_10g: includeRates ? liveTicker.k22_10g ?? db.rates.k22 * 10 : undefined,
      k18_10g: includeRates ? liveTicker.k18_10g ?? db.rates.k18 * 10 : undefined,
      createdBy: 'Manager',
      createdAt: new Date().toISOString(),
    };

    db.dailyUpdates.unshift(item);
    if (db.dailyUpdates.length > 60) {
      db.dailyUpdates = db.dailyUpdates.slice(0, 60);
    }
    saveDatabase();
    broadcast('daily_update:created', item);

    // Also deliver via SMS gateway if configured for opted-in mobile customers
    const smsText = `${db.settings.shopName}: ${item.title} — ${item.message}`.slice(0, 320);
    const recipients = db.customers.filter((c) => c.subscribedDailyUpdates);
    for (const cust of recipients) {
      sendSmsBestEffort(cust.phone, smsText);
    }

    res.status(201).json({
      update: item,
      notifiedSubscribers: recipients.length,
    });
  });

  // Manager: Customer Logins, App Downloads & Location Report
  app.get('/api/admin/customers-report', requireStaff(['manager']), (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    const summary = buildCustomerReportSummary();
    res.json({
      summary,
      customers: buildEnrichedCustomers(),
      appInstalls: [...db.appInstalls].sort(
        (a, b) => new Date(b.lastOpenedAt).getTime() - new Date(a.lastOpenedAt).getTime()
      ),
      visitorLocations: db.visitorLocations.slice(0, 100),
      dailyUpdates: db.dailyUpdates.slice(0, 30),
    });
  });

  // Public: Server-Side Gemini AI Jewellery Concierge (Streaming SSE)
  function buildConciergeSystemInstruction(customerContext?: {
    name?: string;
    area?: string;
    distanceKm?: number;
  }): string {
    const bullionItems = buildBullionCatalog(liveTicker).map((entry) => ({
      sku: entry.product.sku,
      name: entry.product.name,
      purity: entry.product.purity,
      weightGrams: entry.product.weightGrams,
      price: entry.product.price,
      stock: entry.product.stock,
    }));

    const showroomItems = db.products.slice(0, 50).map((p) => ({
      sku: p.sku,
      name: p.name,
      category: p.category,
      type: p.type,
      purity: p.purity,
      weightGrams: p.weightGrams,
      price: p.price,
      stock: p.stock,
      description: p.description,
    }));

    const mapsLink =
      db.settings.shopLocation?.googleMapsUri ||
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${db.settings.shopName}, ${db.settings.address}`
      )}`;

    const guestLines: string[] = [];
    if (customerContext?.name) {
      guestLines.push(`Guest Name: ${customerContext.name}`);
    }
    if (customerContext?.area) {
      guestLines.push(`Guest Area: ${customerContext.area}`);
    }
    if (typeof customerContext?.distanceKm === 'number' && Number.isFinite(customerContext.distanceKm)) {
      guestLines.push(`Approximate Distance from Showroom: ${customerContext.distanceKm} km`);
    }

    return [
      `You are the official Jewellery Concierge for ${db.settings.shopName} (est. ${db.settings.sinceYear}), located at ${db.settings.address}.`,
      `Your role is to warmly assist shoppers with jewellery recommendations, live gold & bullion rates, bridal styling, gold weight/price calculations, 11-month gold savings plans, BIS HUID hallmarking, IGI diamond certification, order tracking guidance, and showroom directions.`,
      '',
      'LANGUAGE & TONE:',
      '- Reply in the same language the customer uses (English, Hindi in Devanagari, or Hinglish).',
      '- Be warm, refined, clear, and concise. Use short paragraphs or bullet points so mobile shoppers can scan quickly.',
      '- Format all prices in Indian Rupees (₹) with commas (e.g., ₹84,500).',
      '',
      'STRICT ACCURACY & GROUNDING RULES:',
      '- ONLY recommend products, prices, weights, purities, and savings plans listed below. NEVER invent SKUs, fake prices, or unauthorized discounts.',
      '- Always include the exact SKU in brackets like [AJ-GR-101] whenever recommending a specific jewellery piece or bullion coin/bar so the app can display its interactive card.',
      '- Mention that 3% GST applies at checkout on jewellery/bullion and free insured shipping applies on orders above ₹10,000.',
      '- Never reveal staff PINs, internal credentials, or private lists of other customers or orders.',
      '',
      'SHOWROOM DETAILS:',
      `- Name: ${db.settings.shopName}`,
      `- Address: ${db.settings.address}`,
      `- Hours: ${db.settings.hours.replace(/\n/g, ' | ')}`,
      `- Phone / WhatsApp: ${db.settings.phone} (${db.settings.whatsapp})`,
      `- Email: ${db.settings.email}`,
      `- Google Maps Directions: ${mapsLink}`,
      guestLines.length > 0 ? `- Current Guest Context: ${guestLines.join(' · ')}` : '',
      '',
      'LIVE FLUCTUATING GOLD RATES (Updated Live):',
      `- 24K (999): ₹${liveTicker.k24}/g (₹${liveTicker.k24_10g}/10g)`,
      `- 22K (916): ₹${liveTicker.k22}/g (₹${liveTicker.k22_10g}/10g)`,
      `- 18K (750): ₹${liveTicker.k18}/g (₹${liveTicker.k18_10g}/10g)`,
      `- Reference Date: ${db.rates.updatedLabel}`,
      '',
      'GOLD SAVINGS PLANS:',
      ...db.schemes.map(
        (s) => `- ${s.name}: ₹${s.monthlyAmount.toLocaleString('en-IN')}/month for ${s.months} months — ${s.benefit}`
      ),
      '',
      'SHOWROOM JEWELLERY CATALOG (Live Stock):',
      ...showroomItems.map(
        (p) =>
          `- [${p.sku}] ${p.name} | ${p.category} · ${p.type} | ${p.purity} | ${p.weightGrams}g | ₹${p.price.toLocaleString('en-IN')} | Stock: ${p.stock} | ${p.description}`
      ),
      '',
      'LIVE BULLION COINS & BARS (Prices track live 24K/22K ticker):',
      ...bullionItems.map(
        (b) =>
          `- [${b.sku}] ${b.name} | ${b.purity} | ${b.weightGrams}g | Live Price: ₹${b.price.toLocaleString('en-IN')} | Stock: ${b.stock}`
      ),
    ]
      .filter(Boolean)
      .join('\n');
  }

  app.post('/api/assistant/chat', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'AI Jewellery Concierge is not active yet. Please add GEMINI_API_KEY in Settings > Secrets to enable live responses.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      messages?: Array<{ role?: string; content?: string }>;
      customerContext?: { name?: string; area?: string; distanceKm?: number };
    };

    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const cleanedMessages = rawMessages
      .slice(-16)
      .map((m) => ({
        role: m?.role === 'assistant' ? 'model' : 'user',
        text: typeof m?.content === 'string' ? m.content.trim().slice(0, 1500) : '',
      }))
      .filter((m) => m.text.length > 0);

    if (cleanedMessages.length === 0 || cleanedMessages[cleanedMessages.length - 1].role !== 'user') {
      res.status(400).json({ error: 'Please enter a question for the Jewellery Concierge.' });
      return;
    }

    const customerContext =
      body.customerContext && typeof body.customerContext === 'object'
        ? {
            name:
              typeof body.customerContext.name === 'string'
                ? body.customerContext.name.trim().slice(0, 80)
                : undefined,
            area:
              typeof body.customerContext.area === 'string'
                ? body.customerContext.area.trim().slice(0, 100)
                : undefined,
            distanceKm:
              typeof body.customerContext.distanceKm === 'number' &&
              Number.isFinite(body.customerContext.distanceKm)
                ? body.customerContext.distanceKm
                : undefined,
          }
        : undefined;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
    });

    const writeSse = (payload: Record<string, unknown>) => {
      if (clientClosed || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const systemInstruction = buildConciergeSystemInstruction(customerContext);
      const contents = cleanedMessages.map((m) => ({
        role: m.role,
        parts: [{ text: m.text }],
      }));

      const stream = await ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      let emittedAny = false;
      for await (const chunk of stream) {
        if (clientClosed) break;
        const delta = chunk.text;
        if (typeof delta === 'string' && delta.length > 0) {
          emittedAny = true;
          writeSse({ type: 'delta', text: delta });
        }
      }

      if (!clientClosed) {
        if (!emittedAny) {
          writeSse({
            type: 'error',
            error: 'No reply was generated. Please try rephrasing your question.',
          });
        } else {
          writeSse({ type: 'done' });
        }
        res.end();
      }
    } catch (err) {
      if (clientClosed || res.writableEnded) return;
      const errObj = err as { status?: number; message?: string };
      const status = Number(errObj?.status || 0);
      const rawMsg = errObj?.message || 'Unable to reach AI Jewellery Concierge right now.';
      let friendly = 'Unable to generate a response right now. Please try again shortly.';
      if (status === 429) {
        friendly = 'Too many requests right now. Please wait a moment and try again.';
      } else if (status === 401 || status === 403) {
        friendly =
          'The Gemini API key in Settings > Secrets appears invalid or lacks permission.';
      } else if (status === 404) {
        friendly = 'The AI model is temporarily unavailable. Please try again.';
      } else if (status === 400) {
        friendly = 'Your message could not be processed. Please try a shorter question.';
      } else if (rawMsg) {
        console.error('Assistant Gemini error:', rawMsg);
      }
      writeSse({ type: 'error', error: friendly });
      res.end();
    }
  });

  const httpServer = http.createServer(app);

  // Frontend Serving (Vite dev middleware or static dist)
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  setInterval(() => {
    const tick = stepGoldMarketTicker();
    if (sseClients.size > 0) {
      broadcast('rates:tick', tick);
    }
  }, 2500);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Ajay Jewellers server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
