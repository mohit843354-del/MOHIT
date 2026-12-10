import type { Product } from '../types';

export type ParsedQRResult =
  | { kind: 'product'; query: string; product?: Product }
  | { kind: 'policy'; policyCode: string }
  | { kind: 'order'; orderId: string }
  | { kind: 'phone'; digits10: string }
  | { kind: 'install'; url: string }
  | { kind: 'url'; url: string }
  | { kind: 'unknown'; raw: string };

export function normalizePolicyCode(input: string): string {
  const cleaned = input.trim().toUpperCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ');
  const match = /^AJ\s*POLICY\s*(\d{1,6})$/i.exec(cleaned);
  if (match) {
    const num = match[1].padStart(3, '0');
    return `AJ POLICY ${num}`;
  }
  return cleaned;
}

export function findProductByScanToken(token: string, products: Product[]): Product | undefined {
  const clean = token.trim().toLowerCase();
  if (!clean) return undefined;
  return products.find(
    (p) => p.sku.toLowerCase() === clean || p.id.toLowerCase() === clean
  );
}

export function parseScannedQR(rawText: string, products: Product[]): ParsedQRResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { kind: 'unknown', raw: '' };
  }

  // 1. JSON payload (e.g. {"type":"product","sku":"AJ-GR-101"})
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        sku?: string;
        productId?: string;
        policy?: string;
        policyId?: string;
        order?: string;
        orderId?: string;
      };
      const skuToken = parsed.sku || parsed.productId;
      if (skuToken) {
        return {
          kind: 'product',
          query: String(skuToken),
          product: findProductByScanToken(String(skuToken), products),
        };
      }
      const policyToken = parsed.policy || parsed.policyId;
      if (policyToken) {
        return { kind: 'policy', policyCode: normalizePolicyCode(String(policyToken)) };
      }
      const orderToken = parsed.order || parsed.orderId;
      if (orderToken) {
        return { kind: 'order', orderId: String(orderToken).trim().toUpperCase() };
      }
    } catch {
      // fall through to URL / plain text parsing
    }
  }

  // 2. Full URL (e.g. https://store.com/?sku=AJ-GR-101 or ?policy=AJ+POLICY+001)
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/?')) {
    try {
      const url = trimmed.startsWith('/?')
        ? new URL(trimmed, 'https://ajayjewellers.local')
        : new URL(trimmed);

      const skuParam = url.searchParams.get('sku') || url.searchParams.get('product');
      if (skuParam) {
        return {
          kind: 'product',
          query: skuParam.trim(),
          product: findProductByScanToken(skuParam, products),
        };
      }

      const policyParam = url.searchParams.get('policy');
      if (policyParam) {
        return {
          kind: 'policy',
          policyCode: normalizePolicyCode(policyParam),
        };
      }

      const orderParam = url.searchParams.get('order');
      if (orderParam) {
        return {
          kind: 'order',
          orderId: orderParam.trim().toUpperCase(),
        };
      }

      if (url.searchParams.get('install') === '1') {
        return { kind: 'install', url: trimmed };
      }

      return { kind: 'url', url: trimmed };
    } catch {
      // fall through
    }
  }

  // 3. Direct product match by SKU or Product ID
  const directProduct = findProductByScanToken(trimmed, products);
  if (directProduct) {
    return { kind: 'product', query: directProduct.sku, product: directProduct };
  }

  // 4. Policy code format: AJ POLICY 001 or AJ-POLICY-001
  if (/^AJ[\s_-]*POLICY[\s_-]*\d+/i.test(trimmed)) {
    return { kind: 'policy', policyCode: normalizePolicyCode(trimmed) };
  }

  // 5. Order ID format: AJ-1042 or AJ 1042
  if (/^AJ[\s-]?\d{3,6}$/i.test(trimmed)) {
    const digits = trimmed.replace(/\D/g, '');
    return { kind: 'order', orderId: `AJ-${digits}` };
  }

  // 6. SKU pattern even if currently not matched locally: AJ-XX-123
  if (/^AJ-[A-Z]{2,4}-\d{2,5}$/i.test(trimmed)) {
    return { kind: 'product', query: trimmed.toUpperCase() };
  }

  // 7. Phone / tel QR (10-digit Indian mobile number)
  const cleanDigits = trimmed.replace(/^tel:/i, '').replace(/\D/g, '');
  if (cleanDigits.length >= 10 && cleanDigits.length <= 13 && /^\+?(?:tel:)?[\d\s()-]+$/i.test(trimmed)) {
    return { kind: 'phone', digits10: cleanDigits.slice(-10) };
  }

  return { kind: 'unknown', raw: trimmed };
}
