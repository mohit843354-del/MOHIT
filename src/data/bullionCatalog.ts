import type { GoldRates, LiveGoldRates, Product } from '../types';

export interface BullionSpec {
  id: string;
  sku: string;
  name: string;
  kind: 'coin' | 'bar';
  type: string;
  weightGrams: number;
  imageUrl: string;
  description: string;
}

export interface BullionCatalogItem {
  spec: BullionSpec;
  product: Product;
  gstAmount: number;
  finalPrice: number;
}

export const BULLION_SPECS: BullionSpec[] = [
  {
    id: 'bullion-coin-1g',
    sku: 'AJ-COIN-1G',
    name: '1 Gram 24K Gold Coin',
    kind: 'coin',
    type: '24K Minted Gold Coin',
    weightGrams: 1,
    imageUrl: '/src/assets/images/coin_1g_ajay_1796814748521.jpg',
    description:
      '1 Gram 24K (999.9 purity) minted gold coin embossed with the signature AJ emblem, sealed inside an Ajay Jewellers tamper-proof burgundy assay packaging card.',
  },
  {
    id: 'bullion-coin-2g',
    sku: 'AJ-COIN-2G',
    name: '2 Gram 24K Gold Coin',
    kind: 'coin',
    type: '24K Minted Gold Coin',
    weightGrams: 2,
    imageUrl: '/src/assets/images/coin_2g_ajay_1796814748700.jpg',
    description:
      '2 Gram 24K (999.9 purity) minted gold coin embossed with the AJ monogram crest and lotus rim, sealed in an official Ajay Jewellers certi-card packaging.',
  },
  {
    id: 'bullion-coin-5g',
    sku: 'AJ-COIN-5G',
    name: '5 Gram 24K Gold Coin',
    kind: 'coin',
    type: '24K Minted Gold Coin',
    weightGrams: 5,
    imageUrl: '/src/assets/images/coin_5g_ajay_1796814749331.jpg',
    description:
      '5 Gram 24K (999.9 purity) scalloped-border gold coin stamped with the AJ logo, presented in a sealed Ajay Jewellers velvet-finish assay card.',
  },
  {
    id: 'bullion-coin-10g',
    sku: 'AJ-COIN-10G',
    name: '10 Gram 24K Gold Coin',
    kind: 'coin',
    type: '24K Minted Gold Coin',
    weightGrams: 10,
    imageUrl: '/src/assets/images/coin_10g_ajay_1796814748004.jpg',
    description:
      '10 Gram 24K (999.9 purity) heirloom gold coin bearing the AJ crest and guilloche border, sealed inside a numbered Ajay Jewellers assay certificate card.',
  },
  {
    id: 'bullion-bar-50g',
    sku: 'AJ-BAR-50G',
    name: '50 Gram 24K Gold Bar',
    kind: 'bar',
    type: '24K Minted Gold Bar',
    weightGrams: 50,
    imageUrl: '/src/assets/images/bar_50g_ajay_1796814748129.jpg',
    description:
      '50 Gram 24K (999.9 purity) mirror-finished bullion bar stamped with the AJ emblem and Ajay Jewellers hallmark inside tamper-proof assay card packaging.',
  },
  {
    id: 'bullion-bar-100g',
    sku: 'AJ-BAR-100G',
    name: '100 Gram 24K Gold Bar',
    kind: 'bar',
    type: '24K Minted Gold Bar',
    weightGrams: 100,
    imageUrl: '/src/assets/images/bar_100g_ajay_1796814748448.jpg',
    description:
      '100 Gram 24K (999.9 purity) investment bullion bar engraved with the AJ monogram crest and Ajay Jewellers seal inside a certified tamper-proof assay card.',
  },
];

export function resolve24KPerGram(rates: GoldRates | LiveGoldRates): number {
  const maybeLive = rates as Partial<LiveGoldRates>;
  if (typeof maybeLive.k24_10g === 'number' && maybeLive.k24_10g > 0) {
    return maybeLive.k24_10g / 10;
  }
  return Math.max(1, rates.k24);
}

export function computeBullionPricing(weightGrams: number, rates: GoldRates | LiveGoldRates) {
  const k24PerGram = resolve24KPerGram(rates);
  const preGstPrice = Math.round(weightGrams * k24PerGram * 1.02);
  const gstAmount = Math.round(preGstPrice * 0.03);
  const finalPrice = preGstPrice + gstAmount;
  return { preGstPrice, gstAmount, finalPrice };
}

export function buildBullionCatalog(rates: GoldRates | LiveGoldRates): BullionCatalogItem[] {
  const stamp =
    (rates as Partial<LiveGoldRates>).tickedAt || rates.updatedAt || new Date().toISOString();

  return BULLION_SPECS.map((spec) => {
    const { preGstPrice, gstAmount, finalPrice } = computeBullionPricing(spec.weightGrams, rates);
    const product: Product = {
      id: spec.id,
      sku: spec.sku,
      name: spec.name,
      category: 'bullion',
      type: spec.type,
      purity: '24K (999.9)',
      weightGrams: spec.weightGrams,
      price: preGstPrice,
      stock: 25,
      featured: true,
      imageUrl: spec.imageUrl,
      description: spec.description,
      updatedAt: stamp,
    };
    return {
      spec,
      product,
      gstAmount,
      finalPrice,
    };
  });
}

export function getBullionSpecById(productId: string): BullionSpec | undefined {
  return BULLION_SPECS.find((item) => item.id === productId);
}
