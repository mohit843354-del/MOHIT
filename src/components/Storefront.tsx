import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Award,
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Gem,
  MapPin,
  Menu,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  CustomerLocationInfo,
  CustomerProfile,
  GoldRates,
  JewelleryCategory,
  LiveGoldRates,
  PolicyLookupItem,
  Product,
  SavingsScheme,
  SchemeApplication,
  ShopSettings,
} from '../types';
import type { BullionCatalogItem } from '../data/bullionCatalog';
import { getPolicyDeepLinkUrl } from '../hooks/usePWAInstall';
import { formatDateTime, formatINR } from '../utils/format';
import { AppQRCodeCard } from './AppQRCode';
import { GoldRateCalculator } from './GoldRateCalculator';
import { HindiBrandFilms } from './HindiBrandFilms';
import { JewelleryMedia } from './JewelleryMedia';
import { PWAInstallButton } from './PWAInstallButton';
import { ShopGoogleMapSection } from './ShopGoogleMapSection';

interface StorefrontProps {
  products: Product[];
  bullionCatalog: BullionCatalogItem[];
  rates: GoldRates;
  liveRates?: LiveGoldRates;
  settings: ShopSettings;
  schemes: SavingsScheme[];
  loading: boolean;
  bagCount: number;
  bagQuantities: Record<string, number>;
  hasMapsKey: boolean;
  customerLocation: CustomerLocationInfo | null;
  locationLoading: boolean;
  customerProfile: CustomerProfile | null;
  unreadDailyCount: number;
  externalPolicyLookup?: { code: string; nonce: number } | null;
  onAddToBag: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onOpenBag: () => void;
  onOpenTracker: () => void;
  onOpenStaffPortal: () => void;
  onOpenScanner: (hint?: 'all' | 'product' | 'policy' | 'order') => void;
  onRequestLocation: () => void;
  onOpenCustomerLogin: () => void;
  onOpenDailyUpdates: () => void;
  onOpenAssistant: () => void;
}

const CATEGORIES: {
  id: 'all' | JewelleryCategory;
  label: string;
  subtitle: string;
  image: string;
}[] = [
  {
    id: 'all',
    label: 'All Jewellery',
    subtitle: 'Full Atelier',
    image: '/src/assets/images/hero_bridal_jewellery_1796748575005.jpg',
  },
  {
    id: 'gold',
    label: '22K Gold',
    subtitle: 'BIS 916 Hallmarked',
    image: '/src/assets/images/product_gold_necklace_1796748576544.jpg',
  },
  {
    id: 'diamond',
    label: 'Diamonds',
    subtitle: 'Certified Solitaires',
    image: '/src/assets/images/product_diamond_earrings_1796748574231.jpg',
  },
  {
    id: 'silver',
    label: '925 Silver',
    subtitle: 'Payal & Filigree',
    image: '/src/assets/images/editorial_silver_treasure_1796812209212.jpg',
  },
  {
    id: 'bridal',
    label: 'Bridal',
    subtitle: 'Rivaah Trousseau',
    image: '/src/assets/images/product_bridal_set_1796748575627.jpg',
  },
];

const HERO_SLIDES: {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  image: string;
  objectPosition: string;
  alt: string;
  primaryLabel: string;
  primaryCategory: 'all' | JewelleryCategory;
}[] = [
  {
    id: 'rivaah-burgundy',
    eyebrow: 'Rivaah Bridal Heritage · 22K Hallmarked Gold',
    title: 'Bridal Glory, Crafted for Generations',
    description:
      'Discover layered kundan rani haars, sculpted 22K chokers, and heirloom wedding ornaments crafted at Ajay Jewellers.',
    image: '/src/assets/images/hero_tanishq_bridal_burgundy_1796812210587.jpg',
    objectPosition: 'object-[68%_18%]',
    alt: 'Indian bride in deep burgundy silk saree wearing Ajay Jewellers 22K gold kundan bridal choker, rani haar, and bangles',
    primaryLabel: 'Explore Bridal Edit',
    primaryCategory: 'bridal',
  },
  {
    id: 'signature-gold',
    eyebrow: 'Signature 916 Gold & Temple Filigree',
    title: 'Jewellery Made for Your Moments',
    description:
      'BIS hallmarked 22K gold, certified IGI diamonds, and timeless festive designs worn with grace across Araria.',
    image: '/src/assets/images/hero_model_bridal_ajay_1796810968179.jpg',
    objectPosition: 'object-[70%_18%]',
    alt: 'Model wearing Ajay Jewellers 22K gold bridal necklace, jhumka earrings, and layered temple jewellery',
    primaryLabel: 'Shop 22K Gold',
    primaryCategory: 'gold',
  },
  {
    id: 'showroom-atelier',
    eyebrow: 'Kali Mandir Chowk · Flagship Salon',
    title: 'Experience Timeless Craft in Person',
    description:
      'Visit our Araria showroom near SBI Main Branch for private bridal consultations, live bullion transparency, and custom orders.',
    image: '/src/assets/images/model_lady_showroom_campaign_1796810970920.jpg',
    objectPosition: 'object-[65%_22%]',
    alt: 'Model wearing Ajay Jewellers temple gold necklace inside the Kali Mandir Chowk luxury showroom',
    primaryLabel: 'Browse All Jewellery',
    primaryCategory: 'all',
  },
];

const TRUST_PILLARS = [
  {
    icon: ShieldCheck,
    title: '100% BIS 916 Hallmarked',
    detail: 'Every gold ornament carries certified HUID purity assurance.',
  },
  {
    icon: RefreshCw,
    title: '100% Exchange Value',
    detail: 'Transparent live-rate trade-ins on all hallmarked gold jewellery.',
  },
  {
    icon: Gem,
    title: 'Certified Solitaires',
    detail: 'Ethically sourced, laboratory-graded natural diamond creations.',
  },
  {
    icon: Award,
    title: 'Showroom Legacy',
    detail: 'Generations of trusted craftsmanship at Kali Mandir Chowk.',
  },
];

export function Storefront({
  products,
  bullionCatalog,
  rates,
  liveRates,
  settings,
  schemes,
  loading,
  bagCount,
  bagQuantities,
  hasMapsKey,
  customerLocation,
  locationLoading,
  customerProfile,
  unreadDailyCount,
  externalPolicyLookup = null,
  onAddToBag,
  onSelectProduct,
  onOpenBag,
  onOpenTracker,
  onOpenStaffPortal,
  onOpenScanner,
  onRequestLocation,
  onOpenCustomerLogin,
  onOpenDailyUpdates,
  onOpenAssistant,
}: StorefrontProps) {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [activeCategory, setActiveCategory] = useState<'all' | JewelleryCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Savings scheme direct registration & lookup state
  const [policyTab, setPolicyTab] = useState<'enroll' | 'lookup'>('enroll');
  const [appName, setAppName] = useState('');
  const [appPhone, setAppPhone] = useState('');
  const [appEmail, setAppEmail] = useState('');
  const [appPlan, setAppPlan] = useState('');
  const [appMessage, setAppMessage] = useState('');
  const [appStatus, setAppStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [appSubmitting, setAppSubmitting] = useState(false);
  const [confirmedPolicy, setConfirmedPolicy] = useState<SchemeApplication | null>(null);
  const [confirmedPolicyQrUrl, setConfirmedPolicyQrUrl] = useState('');

  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResults, setLookupResults] = useState<PolicyLookupItem[] | null>(null);

  useEffect(() => {
    if (heroPaused) return;
    const id = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, [heroPaused]);

  useEffect(() => {
    if (!confirmedPolicy) {
      setConfirmedPolicyQrUrl('');
      return;
    }
    let active = true;
    const link = getPolicyDeepLinkUrl(confirmedPolicy.id, settings.publicAppUrl);
    QRCode.toDataURL(link, {
      width: 300,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#832729', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setConfirmedPolicyQrUrl(url);
      })
      .catch(() => {
        if (active) setConfirmedPolicyQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [confirmedPolicy, settings.publicAppUrl]);

  useEffect(() => {
    if (!externalPolicyLookup?.code) return;
    const code = externalPolicyLookup.code.trim();
    if (!code) return;

    setPolicyTab('lookup');
    setLookupQuery(code);
    setLookupError(null);
    setLookupLoading(true);

    const el = document.getElementById('schemes');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });

    fetch(`/api/schemes/lookup?q=${encodeURIComponent(code)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not look up policy status.');
        setLookupResults((data.policies as PolicyLookupItem[]) ?? []);
      })
      .catch((err) => {
        setLookupResults(null);
        setLookupError(err instanceof Error ? err.message : 'Unable to check policy status.');
      })
      .finally(() => {
        setLookupLoading(false);
      });
  }, [externalPolicyLookup]);

  const selectedPlan = schemes.some((s) => s.name === appPlan)
    ? appPlan
    : schemes[0]?.name || appPlan || '11-Month Swarna Plan';

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (activeCategory !== 'all' && p.category !== activeCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q) ||
        p.purity.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    });
  }, [products, activeCategory, searchQuery]);

  async function submitPolicyEnrollment(e: React.FormEvent) {
    e.preventDefault();
    setAppStatus(null);
    setAppSubmitting(true);
    try {
      const res = await fetch('/api/schemes/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: appName,
          phone: appPhone,
          email: appEmail,
          planName: selectedPlan,
          message: appMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not complete registration.');
      setConfirmedPolicy(data as SchemeApplication);
      setAppName('');
      setAppPhone('');
      setAppEmail('');
      setAppMessage('');
    } catch (err) {
      setAppStatus({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : `Unable to register right now. Please call ${settings.phone}.`,
      });
    } finally {
      setAppSubmitting(false);
    }
  }

  async function searchPolicyStatus(e: React.FormEvent) {
    e.preventDefault();
    setLookupError(null);
    setLookupLoading(true);
    try {
      const res = await fetch(`/api/schemes/lookup?q=${encodeURIComponent(lookupQuery.trim())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not look up policy status.');
      setLookupResults((data.policies as PolicyLookupItem[]) ?? []);
    } catch (err) {
      setLookupResults(null);
      setLookupError(err instanceof Error ? err.message : 'Unable to check policy status.');
    } finally {
      setLookupLoading(false);
    }
  }

  const activeSlide = HERO_SLIDES[heroIndex] ?? HERO_SLIDES[0];

  return (
    <div className="min-h-screen flex flex-col bg-[#faf6f0] text-[#2b1d1d]">
      {/* Slim Dismissible Burgundy Announcement Bar */}
      {settings.banner && !bannerDismissed && (
        <div className="bg-[#832729] text-[#f7efe2] px-4 py-2 text-xs tracking-wide flex items-center justify-center relative min-h-[36px]">
          <p className="text-center pr-6 truncate">{settings.banner}</p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            className="absolute right-3 p-1 text-[#f7efe2]/80 hover:text-white transition-colors cursor-pointer"
            aria-label="Dismiss announcement"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#e8dfd3]">
        <div className="max-w-7xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Mark + Single-line Wordmark */}
          <a
            href="#home"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <img
              src="/assets/aistudio/IMG-20261209-WA0000_7293e612.jpg"
              alt="Ajay Jewellers logo"
              referrerPolicy="no-referrer"
              className="w-9 h-9 md:w-10 md:h-10 object-cover border border-[#e8dfd3] shrink-0"
            />
            <span className="font-display text-xl md:text-2xl tracking-[0.12em] font-semibold text-[#832729]">
              {settings.shopName}
            </span>
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="hidden lg:flex items-center gap-3.5 xl:gap-5 text-[11px] xl:text-xs uppercase tracking-[0.12em] text-[#2b1d1d]">
            <a
              href="#collections"
              className="hover:text-[#832729] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Collections
            </a>
            <a
              href="#bullion"
              className="hover:text-[#832729] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Coins &amp; Bars
            </a>
            <a
              href="#films"
              className="hover:text-[#832729] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Hindi Films
            </a>
            <a
              href="#gold-rate"
              className="hover:text-[#832729] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Gold Rate
            </a>
            <a
              href="#location"
              className="hover:text-[#832729] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Shop Map
            </a>
            <a
              href="#schemes"
              className="hover:text-[#832729] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Savings
            </a>
            <button
              type="button"
              onClick={onOpenTracker}
              className="hover:text-[#832729] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 uppercase tracking-[0.12em] cursor-pointer"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={onOpenStaffPortal}
              className="hover:text-[#832729] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 uppercase tracking-[0.12em] cursor-pointer"
            >
              Staff Portal
            </button>
          </nav>

          {/* Zone 3: Updates + App QR / Install + Bag + Mobile Menu Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenDailyUpdates}
              className="relative px-2.5 py-2 border border-[#e8dfd3] hover:border-[#b88635] bg-white text-[#832729] text-xs uppercase tracking-widest flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={
                customerProfile
                  ? `Daily Updates (${customerProfile.phone})`
                  : 'Customer Mobile Login & Daily Updates'
              }
            >
              <Bell className="w-3.5 h-3.5 text-[#b88635]" />
              <span className="hidden sm:inline lg:hidden xl:inline">
                {customerProfile ? 'Updates' : 'Login'}
              </span>
              {unreadDailyCount > 0 && (
                <span className="font-mono text-[10px] bg-[#832729] text-white px-1 py-0.2 tabular-nums">
                  {unreadDailyCount}
                </span>
              )}
            </button>
            <PWAInstallButton
              variant="header"
              publicAppUrl={settings.publicAppUrl}
              onOpenScanner={() => onOpenScanner('all')}
            />
            <button
              type="button"
              onClick={onOpenBag}
              className="px-4 py-2 bg-[#832729] hover:bg-[#5d1a1c] text-white text-xs uppercase tracking-widest flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Bag</span>
              <span className="tabular-nums">({bagCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 border border-[#e8dfd3] text-[#2b1d1d]"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-t border-[#e8dfd3] px-5 py-4 flex flex-col gap-3 text-xs uppercase tracking-[0.14em]">
            <a
              href="#collections"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-[#2b1d1d]"
            >
              Collections
            </a>
            <a
              href="#bullion"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-[#2b1d1d]"
            >
              Coins &amp; Bars
            </a>
            <a
              href="#films"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-[#2b1d1d]"
            >
              Hindi Films
            </a>
            <a
              href="#gold-rate"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-[#2b1d1d]"
            >
              Gold Rate
            </a>
            <a
              href="#location"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-[#2b1d1d] flex items-center gap-1.5"
            >
              <MapPin className="w-3.5 h-3.5 text-[#832729]" />
              <span>Shop Map &amp; Directions</span>
            </a>
            <a
              href="#schemes"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-[#2b1d1d]"
            >
              Savings
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenCustomerLogin();
              }}
              className="py-1.5 text-left uppercase tracking-[0.14em] text-[#832729] font-medium"
            >
              {customerProfile
                ? `Customer App: +91 ${customerProfile.phone}`
                : 'Customer Login (Daily Updates)'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenTracker();
              }}
              className="py-1.5 text-left uppercase tracking-[0.14em] text-[#2b1d1d]"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAssistant();
              }}
              className="py-1.5 text-left uppercase tracking-[0.14em] text-[#832729] font-medium flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#b88635]" />
              <span>AI Jewellery Concierge</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenStaffPortal();
              }}
              className="py-1.5 text-left uppercase tracking-[0.14em] text-[#832729] font-semibold"
            >
              Staff Portal (Manager & Uploader)
            </button>
            <PWAInstallButton
              variant="menu"
              publicAppUrl={settings.publicAppUrl}
              onAction={() => setMobileMenuOpen(false)}
              onOpenScanner={() => onOpenScanner('all')}
            />
          </div>
        )}
      </header>

      {/* Section 1: Tanishq-Style Campaign Hero Showcase Slider */}
      <section
        id="home"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        className="relative h-[540px] md:h-[620px] overflow-hidden bg-[#431214]"
      >
        {HERO_SLIDES.map((slide, idx) => (
          <img
            key={slide.id}
            src={slide.image}
            alt={slide.alt}
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover ${slide.objectPosition} transition-opacity duration-700 ${
              idx === heroIndex ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-r from-[#431214]/95 via-[#5d1a1c]/68 to-[#431214]/15" />

        <div className="relative z-10 h-full max-w-7xl mx-auto px-6 md:px-10 flex flex-col items-center md:items-start justify-center text-center md:text-left text-white">
          <p className="text-xs tracking-[0.26em] uppercase text-[#eed7a1]">
            {activeSlide.eyebrow}
          </p>
          <h1
            className="font-display text-4xl sm:text-5xl md:text-6xl font-semibold mt-3 max-w-xl leading-[1.08]"
            style={{ textWrap: 'balance' }}
          >
            {activeSlide.title}
          </h1>
          <p className="mt-4 text-sm md:text-base text-[#f7efe2]/90 max-w-md leading-relaxed">
            {activeSlide.description}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center md:justify-start gap-3">
            <a
              href="#collections"
              onClick={() => setActiveCategory(activeSlide.primaryCategory)}
              className="px-7 py-3.5 bg-[#b88635] hover:bg-[#956a25] text-white text-xs uppercase tracking-[0.16em] font-medium transition-colors"
            >
              {activeSlide.primaryLabel}
            </a>
            <button
              type="button"
              onClick={onOpenTracker}
              className="px-7 py-3.5 border border-[#eed7a1]/80 hover:bg-white hover:text-[#832729] text-white text-xs uppercase tracking-[0.16em] transition-colors cursor-pointer"
            >
              Track Live Order
            </button>
          </div>
        </div>

        {/* Hero Slide Controls */}
        <div className="absolute inset-x-0 bottom-5 z-20 max-w-7xl mx-auto px-6 md:px-10 flex items-center justify-between pointer-events-none">
          <div className="flex items-center gap-2 pointer-events-auto">
            {HERO_SLIDES.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => setHeroIndex(idx)}
                aria-label={`View campaign slide ${idx + 1}: ${slide.title}`}
                className={`h-1.5 transition-all cursor-pointer ${
                  idx === heroIndex ? 'w-9 bg-[#eed7a1]' : 'w-4 bg-white/40 hover:bg-white/75'
                }`}
              />
            ))}
          </div>
          <div className="hidden sm:flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={() =>
                setHeroIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
              }
              aria-label="Previous campaign slide"
              className="w-9 h-9 bg-[#431214]/75 hover:bg-[#832729] border border-[#eed7a1]/45 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setHeroIndex((prev) => (prev + 1) % HERO_SLIDES.length)}
              aria-label="Next campaign slide"
              className="w-9 h-9 bg-[#431214]/75 hover:bg-[#832729] border border-[#eed7a1]/45 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Section 2: Today's Live Bullion Rate Bar + Interactive Rate Calculator */}
      {(() => {
        const displayRates: LiveGoldRates = liveRates ?? {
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
        const tickCards = [
          {
            label: '24K (999) · 10g',
            price: displayRates.k24_10g ?? displayRates.k24 * 10,
            delta: displayRates.delta24_10g ?? displayRates.delta24 * 10,
            net: displayRates.net24_10g ?? displayRates.net24 * 10,
          },
          {
            label: '22K (916) · 10g',
            price: displayRates.k22_10g ?? displayRates.k22 * 10,
            delta: displayRates.delta22_10g ?? displayRates.delta22 * 10,
            net: displayRates.net22_10g ?? displayRates.net22 * 10,
          },
          {
            label: '18K (750) · 10g',
            price: displayRates.k18_10g ?? displayRates.k18 * 10,
            delta: displayRates.delta18_10g ?? displayRates.delta18 * 10,
            net: displayRates.net18_10g ?? displayRates.net18 * 10,
          },
        ];

        return (
          <>
            <section
              id="gold-rate"
              className="bg-[#832729] text-white py-10 px-6 border-b border-[#9b3a3c]"
            >
              <div className="max-w-5xl mx-auto text-center">
                <p className="text-[11px] uppercase tracking-[0.24em] text-[#eed7a1]">
                  {settings.shopName} · Live Bullion Market Desk
                </p>
                <h2 className="font-display text-3xl text-white mt-1">
                  Today&apos;s Gold Rate (Per 10 Grams)
                </h2>
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-3xl mx-auto">
                  {tickCards.map((card) => {
                    const isDown =
                      card.delta < 0 || (card.delta === 0 && displayRates.direction === 'down');
                    const isUp =
                      card.delta > 0 || (card.delta === 0 && displayRates.direction === 'up');
                    const borderTone = isDown
                      ? 'border-rose-400/70'
                      : isUp
                        ? 'border-emerald-400/70'
                        : 'border-[#9b3a3c]';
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
                    const signNet = `${card.net >= 0 ? '+' : '-'}₹${Math.abs(card.net)}`;

                    return (
                      <div
                        key={card.label}
                        className={`relative overflow-hidden py-4 px-3 border ${borderTone} bg-[#5d1a1c] transition-colors duration-300`}
                      >
                        {displayRates.tickedAt && flashClass && (
                          <span
                            key={`${card.label}-${displayRates.tickedAt}`}
                            aria-hidden="true"
                            className={`pointer-events-none absolute inset-0 ${flashClass}`}
                          />
                        )}
                        <div className="relative z-10">
                          <span className="block text-xs uppercase tracking-[0.16em] text-[#eed7a1]">
                            {card.label}
                          </span>
                          <strong
                            key={`${card.label}-val-${displayRates.tickedAt}`}
                            className={`font-display text-3xl font-semibold tabular-nums mt-1 block ${textFlashClass}`}
                          >
                            {formatINR(card.price)}
                          </strong>
                          <div className="mt-2 flex items-center justify-center gap-2 text-xs tabular-nums">
                            <span
                              className={`inline-block w-2 h-2 animate-pulse ${
                                isDown
                                  ? 'bg-[#fb7185]'
                                  : isUp
                                    ? 'bg-[#4ade80]'
                                    : 'bg-[#eed7a1]'
                              }`}
                            />
                            <span
                              className={`font-mono font-medium ${
                                isDown
                                  ? 'text-[#fb7185]'
                                  : isUp
                                    ? 'text-[#4ade80]'
                                    : 'text-[#eed7a1]'
                              }`}
                            >
                              {isDown ? '▼' : isUp ? '▲' : '•'} {signDelta}
                            </span>
                            <span className="text-[#f7efe2]/70 font-mono text-[11px]">
                              ({signNet})
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-4 text-xs text-[#f7efe2]/85">
                  Per 10 grams · Base rate updated {displayRates.updatedLabel} · Live bullion
                  movement within ±₹450 · Final billing includes making charges and 3% GST.
                </p>
              </div>
            </section>

            <GoldRateCalculator rates={displayRates} />

            {/* Section 2B: Ajay Jewellers 24K Minted Gold Coins & Bars (1g to 100g) */}
            <section
              id="bullion"
              className="bg-[#f7efe2] border-b border-[#e8dfd3] py-16 md:py-20 px-6"
            >
              <div className="max-w-7xl mx-auto">
                <div className="text-center max-w-2xl mx-auto">
                  <p className="text-xs uppercase tracking-[0.24em] text-[#956a25]">
                    {settings.shopName} · 24K (999.9) Assay Mint
                  </p>
                  <h2
                    className="font-display text-3xl md:text-4xl font-semibold text-[#2b1d1d] mt-1.5"
                    style={{ textWrap: 'balance' }}
                  >
                    24K Gold Coins &amp; Bullion Bars
                  </h2>
                  <p className="text-sm text-[#6d5c5a] mt-2">
                    Embossed with the signature AJ crest inside sealed Ajay Jewellers certi-card
                    packaging — live 24K pricing inclusive of 3% GST.
                  </p>
                </div>

                <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
                  {bullionCatalog.map(({ spec, product, finalPrice }) => {
                    const inBag = bagQuantities[product.id] ?? 0;
                    const maxInBag = inBag >= product.stock;

                    return (
                      <article
                        key={product.id}
                        className="group bg-white border border-[#e8dfd3] flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#dcc7a1]"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product)}
                          className="aspect-[4/3] w-full overflow-hidden bg-[#faf6f0] border-b border-[#e8dfd3] text-left cursor-pointer"
                        >
                          <JewelleryMedia
                            src={product.imageUrl}
                            alt={`${settings.shopName} ${spec.name} with AJ logo in sealed assay packaging card`}
                            category="bullion"
                            className="transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                        </button>

                        <div className="p-5 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="text-xs text-[#6d5c5a] flex items-center gap-1.5 truncate">
                              <span>24K (999.9)</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{spec.weightGrams}g</span>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#832729] font-medium">
                                {spec.kind === 'bar' ? 'Assay Sealed Bar' : 'Assay Sealed Coin'}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => onSelectProduct(product)}
                              className="text-left mt-1.5 block w-full cursor-pointer"
                            >
                              <h3 className="font-display text-xl font-semibold text-[#2b1d1d] hover:text-[#832729] transition-colors truncate">
                                {spec.name}
                              </h3>
                            </button>
                            <p className="text-xs text-[#6d5c5a] mt-1 truncate">
                              AJ Emblem · {settings.shopName} Packaging Card
                            </p>
                          </div>

                          <div className="mt-4 pt-3 border-t border-[#e8dfd3]/80 flex items-center justify-between gap-3">
                            <div>
                              <span className="block text-lg font-semibold text-[#956a25] tabular-nums leading-tight">
                                {formatINR(finalPrice)}
                              </span>
                              <span className="block text-[11px] text-[#6d5c5a]">
                                Incl. 3% GST · Live 24K Rate
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={maxInBag}
                              onClick={() => onAddToBag(product)}
                              className="px-4 py-2 bg-[#832729] hover:bg-[#5d1a1c] disabled:opacity-45 text-white text-xs uppercase tracking-widest whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                            >
                              {maxInBag ? 'Max in Bag' : 'Add to Bag'}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>
          </>
        );
      })()}

      {/* Section 3: Tanishq-Style "Shop by Category" Visual Strip + Featured Collections */}
      <section id="collections" className="py-16 md:py-20 px-6 max-w-7xl mx-auto w-full">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs uppercase tracking-[0.24em] text-[#956a25]">
            Shop By Category · {settings.shopName}
          </p>
          <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#2b1d1d] mt-1.5">
            Find Your Signature Piece
          </h2>
          <p className="text-sm text-[#6d5c5a] mt-2">
            Live showroom inventory updated directly from our Kali Mandir Chowk atelier
          </p>
        </div>

        {/* Visual Category Showcase Tiles */}
        <div className="mt-9 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {CATEGORIES.map((cat) => {
            const selected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`group text-left bg-white border transition-all cursor-pointer overflow-hidden ${
                  selected
                    ? 'border-[#832729] ring-1 ring-[#832729]'
                    : 'border-[#e8dfd3] hover:border-[#b88635]'
                }`}
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#f7efe2]">
                  <img
                    src={cat.image}
                    alt={`${cat.label} collection at Ajay Jewellers`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                </div>
                <div className="px-3.5 py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p
                      className={`font-display text-base font-semibold truncate ${
                        selected ? 'text-[#832729]' : 'text-[#2b1d1d]'
                      }`}
                    >
                      {cat.label}
                    </p>
                    <p className="text-[11px] text-[#6d5c5a] truncate">{cat.subtitle}</p>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 shrink-0 transition-transform ${
                      selected
                        ? 'text-[#832729] translate-x-0.5'
                        : 'text-[#956a25] group-hover:translate-x-0.5'
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Category Filter Tabs + Search + Camera QR Scanner */}
        <div className="mt-10 flex flex-col md:flex-row items-center justify-between gap-4 border-b border-[#e8dfd3] pb-5">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`px-4 py-2 text-xs uppercase tracking-[0.14em] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCategory === cat.id
                    ? 'bg-[#832729] text-white border-[#832729]'
                    : 'bg-white text-[#2b1d1d] border-[#e8dfd3] hover:border-[#b88635]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <Search className="w-4 h-4 text-[#6d5c5a] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search piece, purity, or SKU"
                className="w-full pl-9 pr-3 py-2 bg-white border border-[#e8dfd3] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
              />
            </div>
            <button
              type="button"
              onClick={() => onOpenScanner('product')}
              className="px-3.5 py-2 bg-white border border-[#e8dfd3] hover:border-[#b88635] text-xs uppercase tracking-widest text-[#832729] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Scan jewellery SKU QR tag with camera"
            >
              <QrCode className="w-3.5 h-3.5 text-[#b88635]" />
              <span>Scan QR</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-white border border-[#e8dfd3] p-4 animate-pulse">
                <div className="aspect-[4/3] bg-[#efe6d8]" />
                <div className="h-4 bg-[#efe6d8] mt-4 w-2/3" />
                <div className="h-4 bg-[#efe6d8] mt-2 w-1/3" />
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-10 bg-white border border-[#e8dfd3] p-12 text-center">
            <p className="font-display text-xl text-[#2b1d1d]">No matching pieces found</p>
            <p className="text-sm text-[#6d5c5a] mt-1">
              Try clearing your search filter or browsing all categories.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveCategory('all');
                setSearchQuery('');
              }}
              className="mt-4 px-5 py-2.5 bg-[#832729] hover:bg-[#5d1a1c] text-white text-xs uppercase tracking-widest cursor-pointer"
            >
              Show All Jewellery
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {filteredProducts.map((product) => {
              const outOfStock = product.stock <= 0;
              const inBag = bagQuantities[product.id] ?? 0;
              const maxInBag = inBag >= product.stock;

              return (
                <article
                  key={product.id}
                  className="bg-white border border-[#e8dfd3] flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#dcc7a1]"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="aspect-[4/3] w-full overflow-hidden bg-[#faf6f0] border-b border-[#e8dfd3] text-left cursor-pointer"
                  >
                    <JewelleryMedia
                      src={product.imageUrl}
                      alt={product.name}
                      category={product.category}
                    />
                  </button>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-xs text-[#6d5c5a] flex items-center gap-1.5 truncate">
                        <span>{product.purity}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{product.weightGrams}g</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            outOfStock ? 'text-rose-700 font-medium' : 'text-[#832729] font-medium'
                          }
                        >
                          {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="text-left mt-1.5 block w-full cursor-pointer"
                      >
                        <h3 className="font-display text-xl font-semibold text-[#2b1d1d] hover:text-[#832729] transition-colors truncate">
                          {product.name}
                        </h3>
                      </button>
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#e8dfd3]/80 flex items-center justify-between gap-3">
                      <span className="text-base font-semibold text-[#956a25] tabular-nums">
                        {formatINR(product.price)}
                      </span>
                      <button
                        type="button"
                        disabled={outOfStock || maxInBag}
                        onClick={() => onAddToBag(product)}
                        className="px-4 py-2 bg-[#832729] hover:bg-[#5d1a1c] disabled:opacity-45 text-white text-xs uppercase tracking-widest whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                      >
                        {outOfStock ? 'Sold Out' : maxInBag ? 'Max in Bag' : 'Add to Bag'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 4: Hindi Brand Films & Celebrity Ambassadors + Wedding Atelier */}
      <HindiBrandFilms
        shopName={settings.shopName}
        onSelectCategory={(cat) => setActiveCategory(cat)}
      />

      {/* Section 5: The Showroom Promise (4-Pillar Trust Bar) */}
      <section className="bg-[#f7efe2] border-b border-[#e8dfd3] py-12 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-8">
            <p className="text-xs uppercase tracking-[0.24em] text-[#956a25]">
              The {settings.shopName} Promise
            </p>
            <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#2b1d1d] mt-1">
              Crafted with Purity &amp; Transparency
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {TRUST_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="bg-white border border-[#e8dfd3] p-6 text-center space-y-2.5"
                >
                  <div className="w-10 h-10 mx-auto bg-[#faf6f0] border border-[#dcc7a1] flex items-center justify-center text-[#832729]">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#2b1d1d]">
                    {pillar.title === 'Showroom Legacy'
                      ? `Trusted Since ${settings.sinceYear}`
                      : pillar.title}
                  </h3>
                  <p className="text-xs text-[#6d5c5a] leading-relaxed">{pillar.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 6: Gold Savings Scheme & Policy Lookup */}
      <section id="schemes" className="py-16 md:py-20 px-6 max-w-6xl mx-auto w-full">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs uppercase tracking-[0.24em] text-[#956a25]">
            Golden Harvest &amp; Swarna Plans
          </p>
          <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#2b1d1d] mt-1">
            Gold Savings Scheme
          </h2>
          <p className="text-sm text-[#6d5c5a] mt-2">
            Save a fixed monthly amount and redeem 22K hallmarked jewellery with exclusive maturity
            benefits
          </p>
        </div>

        <div className="mt-10 grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
          {schemes.map((plan) => (
            <div
              key={plan.id}
              className="bg-white border border-[#e8dfd3] p-7 text-center flex flex-col justify-between"
            >
              <div>
                <h3 className="font-display text-2xl font-semibold text-[#2b1d1d]">{plan.name}</h3>
                <p className="font-display text-3xl font-semibold text-[#b88635] tabular-nums mt-3">
                  {formatINR(plan.monthlyAmount)}{' '}
                  <span className="text-base font-sans font-normal text-[#6d5c5a]">/ month</span>
                </p>
                <p className="text-xs text-[#6d5c5a] mt-1 tabular-nums">
                  {plan.months} monthly instalments
                </p>
              </div>
              <div className="mt-5 bg-[#faf6f0] border border-[#dcc7a1] px-4 py-3 text-sm text-[#832729]">
                {plan.benefit}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 max-w-xl mx-auto">
          <div className="grid grid-cols-2 border border-[#e8dfd3] bg-white p-1 mb-5">
            <button
              type="button"
              onClick={() => {
                setPolicyTab('enroll');
                setAppStatus(null);
              }}
              className={`py-2.5 px-3 text-xs uppercase tracking-widest transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                policyTab === 'enroll'
                  ? 'bg-[#832729] text-white'
                  : 'text-[#6d5c5a] hover:text-[#2b1d1d]'
              }`}
            >
              Enroll in Plan
            </button>
            <button
              type="button"
              onClick={() => {
                setPolicyTab('lookup');
                setLookupError(null);
              }}
              className={`py-2.5 px-3 text-xs uppercase tracking-widest transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                policyTab === 'lookup'
                  ? 'bg-[#832729] text-white'
                  : 'text-[#6d5c5a] hover:text-[#2b1d1d]'
              }`}
            >
              Check Policy Status
            </button>
          </div>

          {policyTab === 'lookup' ? (
            <div className="bg-white border border-[#e8dfd3] p-7 space-y-5">
              <div className="text-center">
                <h3 className="font-display text-2xl font-semibold text-[#2b1d1d]">
                  Check Policy Status
                </h3>
                <p className="text-xs text-[#6d5c5a] mt-1">
                  Enter your AJ POLICY code or registered 10-digit mobile number
                </p>
              </div>

              <form onSubmit={searchPolicyStatus} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  required
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.target.value)}
                  placeholder="e.g. AJ POLICY 001 or 7903785848"
                  className="flex-1 px-3.5 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                />
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="px-5 py-2.5 bg-[#832729] hover:bg-[#5d1a1c] disabled:opacity-50 text-white text-xs uppercase tracking-widest transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lookupLoading ? 'Checking...' : 'Check Status'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenScanner('policy')}
                  className="px-4 py-2.5 border border-[#e8dfd3] hover:border-[#b88635] bg-[#faf6f0] text-[#832729] text-xs uppercase tracking-widest flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5 text-[#b88635]" />
                  <span>Scan Policy QR</span>
                </button>
              </form>

              {lookupError && (
                <p className="text-xs text-rose-700 text-center">{lookupError}</p>
              )}

              {lookupResults !== null && lookupResults.length === 0 && !lookupError && (
                <p className="text-sm text-[#6d5c5a] text-center py-3 border-t border-[#e8dfd3]">
                  No Gold Savings policy found for &ldquo;{lookupQuery}&rdquo;.
                </p>
              )}

              {lookupResults && lookupResults.length > 0 && (
                <div className="divide-y divide-[#e8dfd3] border-t border-[#e8dfd3]">
                  {lookupResults.map((policy) => {
                    const statusLabel =
                      policy.status === 'enrolled'
                        ? 'Enrolled & Active'
                        : policy.status === 'contacted'
                          ? 'Contacted by Showroom'
                          : 'Registered · Pending Showroom Call';
                    return (
                      <div key={policy.id} className="py-4 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-base font-semibold text-[#832729]">
                            {policy.id}
                          </span>
                          <span
                            className={`text-xs font-medium ${
                              policy.status === 'enrolled'
                                ? 'text-emerald-800'
                                : policy.status === 'contacted'
                                  ? 'text-[#956a25]'
                                  : 'text-[#832729]'
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </div>
                        <p className="text-sm text-[#2b1d1d] font-medium">{policy.planName}</p>
                        <p className="text-xs text-[#6d5c5a] tabular-nums">
                          {policy.name} · {policy.maskedPhone} · {formatDateTime(policy.createdAt)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : confirmedPolicy ? (
            <div className="bg-white border border-[#e8dfd3] p-7 space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs uppercase tracking-widest text-[#6d5c5a]">
                    Policy Registered
                  </p>
                  <h3 className="font-display text-2xl text-[#832729] mt-0.5 font-mono">
                    {confirmedPolicy.id}
                  </h3>
                  <p className="text-sm text-[#2b1d1d] mt-1">
                    Thank you, {confirmedPolicy.name}. Your registration for{' '}
                    <strong>{confirmedPolicy.planName}</strong> is confirmed with mobile number{' '}
                    <span className="tabular-nums">{confirmedPolicy.phone}</span>.
                  </p>
                  {confirmedPolicy.whatsappDelivered && (
                    <p className="text-xs text-emerald-800 mt-2">
                      WhatsApp confirmation sent to {settings.shopName}.
                    </p>
                  )}
                </div>
              </div>
              {confirmedPolicyQrUrl && (
                <div className="bg-[#faf6f0] border border-[#dcc7a1] p-4 flex items-center gap-4">
                  <img
                    src={confirmedPolicyQrUrl}
                    alt={`QR Pass for ${confirmedPolicy.id}`}
                    className="w-20 h-20 bg-white p-1 border border-[#e8dfd3] shrink-0"
                  />
                  <div className="space-y-1.5 min-w-0">
                    <p className="text-xs font-medium text-[#832729]">
                      Your Scannable Policy QR Pass
                    </p>
                    <p className="text-xs text-[#6d5c5a]">
                      Save this QR pass or scan it later to verify your {confirmedPolicy.id} status
                      instantly.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        const a = document.createElement('a');
                        a.href = confirmedPolicyQrUrl;
                        a.download = `${confirmedPolicy.id.replace(/\s+/g, '-')}-QR.png`;
                        a.click();
                      }}
                      className="inline-flex items-center gap-1.5 text-xs text-[#832729] underline underline-offset-4 hover:text-[#b88635] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Save Policy QR (PNG)</span>
                    </button>
                  </div>
                </div>
              )}
              {confirmedPolicy.ownerWhatsappUrl && (
                <a
                  href={confirmedPolicy.ownerWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full py-3 bg-[#832729] hover:bg-[#5d1a1c] text-white text-center text-xs uppercase tracking-widest transition-colors"
                >
                  Send Policy Details on WhatsApp
                </a>
              )}
              <div className="grid sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setLookupQuery(confirmedPolicy.id);
                    setPolicyTab('lookup');
                    setLookupError(null);
                    setLookupResults([
                      {
                        id: confirmedPolicy.id,
                        name: confirmedPolicy.name,
                        maskedPhone: `••••••${confirmedPolicy.phone.replace(/\D/g, '').slice(-4)}`,
                        planName: confirmedPolicy.planName,
                        status: confirmedPolicy.status,
                        createdAt: confirmedPolicy.createdAt,
                      },
                    ]);
                  }}
                  className="w-full py-3 border border-[#e8dfd3] hover:border-[#b88635] text-xs uppercase tracking-widest text-[#832729] cursor-pointer whitespace-nowrap"
                >
                  View Policy Status
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedPolicy(null);
                    setAppStatus(null);
                  }}
                  className="w-full py-3 border border-[#e8dfd3] hover:border-[#b88635] text-xs uppercase tracking-widest text-[#2b1d1d] cursor-pointer whitespace-nowrap"
                >
                  Register Another Policy
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={submitPolicyEnrollment}
              className="bg-white border border-[#e8dfd3] p-7 space-y-4"
            >
              <h3 className="font-display text-2xl font-semibold text-center text-[#2b1d1d]">
                Enroll in a Savings Plan
              </h3>

              <div className="grid sm:grid-cols-2 gap-4">
                <label className="block text-xs text-[#6d5c5a] space-y-1">
                  <span>Full Name *</span>
                  <input
                    type="text"
                    required
                    value={appName}
                    onChange={(e) => setAppName(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                  />
                </label>
                <label className="block text-xs text-[#6d5c5a] space-y-1">
                  <span>Mobile Number *</span>
                  <input
                    type="tel"
                    required
                    value={appPhone}
                    onChange={(e) => setAppPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                  />
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <label className="block text-xs text-[#6d5c5a] space-y-1">
                  <span>Email (Optional)</span>
                  <input
                    type="email"
                    value={appEmail}
                    onChange={(e) => setAppEmail(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                  />
                </label>
                <label className="block text-xs text-[#6d5c5a] space-y-1">
                  <span>Choose a Plan *</span>
                  <select
                    value={selectedPlan}
                    onChange={(e) => setAppPlan(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                  >
                    {schemes.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block text-xs text-[#6d5c5a] space-y-1">
                <span>Message (Optional)</span>
                <textarea
                  rows={2}
                  value={appMessage}
                  onChange={(e) => setAppMessage(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                />
              </label>

              <button
                type="submit"
                disabled={appSubmitting}
                className="w-full py-3.5 bg-[#b88635] hover:bg-[#956a25] disabled:opacity-50 text-white text-xs uppercase tracking-[0.16em] font-medium transition-colors cursor-pointer"
              >
                {appSubmitting ? 'Registering Policy...' : 'Confirm & Generate Policy'}
              </button>

              {appStatus && (
                <p
                  className={`text-xs text-center pt-1 ${
                    appStatus.type === 'ok' ? 'text-emerald-800' : 'text-rose-700'
                  }`}
                >
                  {appStatus.text}
                </p>
              )}
            </form>
          )}
        </div>
      </section>

      {/* Google Maps Flagship Showroom Locator */}
      <ShopGoogleMapSection
        settings={settings}
        hasMapsKey={hasMapsKey}
        customerLocation={customerLocation}
        locationLoading={locationLoading}
        onRequestLocation={onRequestLocation}
      />

      {/* Visit Us + Customer App QR + Footer */}
      <section className="bg-white border-t border-[#e8dfd3] py-12 px-6">
        <div className="max-w-6xl mx-auto grid sm:grid-cols-2 lg:grid-cols-4 gap-8 text-center items-start">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#832729] mb-2">
              Showroom Address
            </h3>
            <p className="text-sm text-[#6d5c5a] whitespace-pre-line">{settings.address}</p>
          </div>
          <div>
            <h3 className="font-display text-lg font-semibold text-[#832729] mb-2">
              Phone &amp; WhatsApp
            </h3>
            <p className="text-sm text-[#6d5c5a] tabular-nums">{settings.phone}</p>
            {settings.whatsapp && (
              <a
                href={`https://wa.me/${settings.whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block mt-2 text-xs uppercase tracking-widest text-[#832729] underline underline-offset-4 hover:text-[#b88635]"
              >
                Chat on WhatsApp
              </a>
            )}
          </div>
          <div>
            <h3 className="font-display text-lg font-semibold text-[#832729] mb-2">
              Opening Hours
            </h3>
            <p className="text-sm text-[#6d5c5a] whitespace-pre-line">{settings.hours}</p>
          </div>
          <div>
            <h3 className="font-display text-lg font-semibold text-[#832729] mb-2">
              Scan for Mobile App
            </h3>
            <AppQRCodeCard
              compact
              shopName={settings.shopName}
              address={settings.address}
              phone={settings.phone}
              publicAppUrl={settings.publicAppUrl}
            />
            <button
              type="button"
              onClick={() => onOpenScanner('all')}
              className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#832729] underline underline-offset-4 hover:text-[#b88635] cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Scan Product / Policy QR</span>
            </button>
          </div>
        </div>
      </section>

      <footer className="bg-[#431214] text-[#f7efe2]/85 py-10 px-6 text-center text-xs space-y-2 mt-auto border-t border-[#9b3a3c]">
        <img
          src="/assets/aistudio/IMG-20261209-WA0000_7293e612.jpg"
          alt="Ajay Jewellers emblem"
          referrerPolicy="no-referrer"
          className="w-12 h-12 mx-auto object-cover border border-[#eed7a1]/45 mb-2"
        />
        <p className="font-display text-xl tracking-[0.14em] font-semibold text-[#eed7a1]">
          {settings.shopName}
        </p>
        <p>
          {settings.email} · {settings.phone}
        </p>
        <p className="pt-1">
          Instagram:{' '}
          <a
            href="https://www.instagram.com/ajay_jewellers_araria/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#eed7a1] hover:underline"
          >
            @ajay_jewellers_araria
          </a>
        </p>
        <div className="pt-3 flex flex-wrap items-center justify-center gap-6 text-[#f7efe2]/75">
          <span>&copy; 2026 {settings.shopName}. All rights reserved.</span>
          <button
            type="button"
            onClick={onOpenStaffPortal}
            className="underline underline-offset-4 hover:text-[#eed7a1] cursor-pointer"
          >
            Staff Portal
          </button>
          <PWAInstallButton
            variant="footer"
            publicAppUrl={settings.publicAppUrl}
            onOpenScanner={() => onOpenScanner('all')}
          />
        </div>
      </footer>
    </div>
  );
}
