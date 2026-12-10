import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, QrCode, ShoppingBag, X } from 'lucide-react';
import type { Product } from '../types';
import { getProductDeepLinkUrl } from '../hooks/usePWAInstall';
import { formatINR } from '../utils/format';
import { JewelleryMedia } from './JewelleryMedia';

interface ProductDetailModalProps {
  product: Product | null;
  publicAppUrl?: string;
  onClose: () => void;
  onAddToBag: (product: Product) => void;
  bagQty: number;
}

export function ProductDetailModal({
  product,
  publicAppUrl = '',
  onClose,
  onAddToBag,
  bagQty,
}: ProductDetailModalProps) {
  const [showQrTag, setShowQrTag] = useState(false);
  const [tagQrDataUrl, setTagQrDataUrl] = useState('');

  useEffect(() => {
    setShowQrTag(false);
    setTagQrDataUrl('');
  }, [product?.id]);

  useEffect(() => {
    if (!product || !showQrTag) return;
    let active = true;
    const link = getProductDeepLinkUrl(product.sku, publicAppUrl);
    QRCode.toDataURL(link, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#832729', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setTagQrDataUrl(url);
      })
      .catch(() => {
        if (active) setTagQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [product, showQrTag, publicAppUrl]);

  if (!product) return null;

  const outOfStock = product.stock <= 0;
  const maxReached = bagQty >= product.stock;
  const gstEstimate = Math.round(product.price * 0.03);
  const isBullion = product.category === 'bullion';
  const totalWithGst = product.price + gstEstimate;

  const handleDownloadTagQr = () => {
    if (!tagQrDataUrl) return;
    const link = document.createElement('a');
    link.href = tagQrDataUrl;
    link.download = `${product.sku}-QR.png`;
    link.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]">
      <div
        className="w-full max-w-3xl bg-[#faf6f0] border border-[#e8dfd3] grid md:grid-cols-2 overflow-hidden max-h-[90vh]"
        role="dialog"
        aria-label={product.name}
      >
        <div className="aspect-[4/3] md:aspect-auto md:h-full bg-white border-b md:border-b-0 md:border-r border-[#e8dfd3] relative">
          <JewelleryMedia
            src={product.imageUrl}
            alt={product.name}
            category={product.category}
          />
        </div>

        <div className="p-6 md:p-8 flex flex-col justify-between bg-white overflow-y-auto">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div className="text-xs text-[#6d5c5a]">
                <span>{product.type}</span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono">{product.sku}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowQrTag((prev) => !prev)}
                  className={`px-2.5 py-1 border text-[11px] uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer ${
                    showQrTag
                      ? 'bg-[#832729] border-[#832729] text-white'
                      : 'border-[#e8dfd3] text-[#832729] hover:border-[#b88635]'
                  }`}
                  title="Show scannable QR tag for this jewellery piece"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Tag QR</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 text-[#6d5c5a] hover:text-[#2b1d1d] transition-colors cursor-pointer"
                  aria-label="Close product detail"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <h2 className="font-display text-2xl md:text-3xl text-[#2b1d1d] mt-2 leading-snug">
              {product.name}
            </h2>

            <div className="mt-3 flex items-baseline gap-3 flex-wrap">
              <span className="text-2xl font-semibold text-[#956a25] tabular-nums">
                {formatINR(isBullion ? totalWithGst : product.price)}
              </span>
              <span className="text-xs text-[#6d5c5a] tabular-nums">
                {isBullion
                  ? `Incl. 3% GST (${formatINR(gstEstimate)}) · Sealed Assay Card`
                  : `+ ${formatINR(gstEstimate)} (3% GST)`}
              </span>
            </div>

            {showQrTag && (
              <div className="mt-4 bg-[#faf6f0] border border-[#dcc7a1] p-4 flex items-center gap-4">
                <div className="p-1.5 bg-white border border-[#e8dfd3] shrink-0">
                  {tagQrDataUrl ? (
                    <img
                      src={tagQrDataUrl}
                      alt={`QR tag for ${product.sku}`}
                      className="w-20 h-20 object-contain"
                    />
                  ) : (
                    <div className="w-20 h-20 flex items-center justify-center">
                      <QrCode className="w-6 h-6 text-[#b88635]" />
                    </div>
                  )}
                </div>
                <div className="space-y-1.5 min-w-0">
                  <p className="text-xs font-medium text-[#832729]">
                    Scannable Piece Tag · <span className="font-mono">{product.sku}</span>
                  </p>
                  <p className="text-xs text-[#6d5c5a]">
                    Scan with the in-app scanner or phone camera to open this piece directly.
                  </p>
                  <button
                    type="button"
                    onClick={handleDownloadTagQr}
                    disabled={!tagQrDataUrl}
                    className="inline-flex items-center gap-1.5 text-xs text-[#832729] underline underline-offset-4 hover:text-[#b88635] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Save Tag QR (PNG)</span>
                  </button>
                </div>
              </div>
            )}

            <p className="text-sm text-[#6d5c5a] leading-relaxed mt-4">
              {product.description ||
                'Handcrafted at Ajay Jewellers with certified hallmarking and lifetime exchange assurance.'}
            </p>

            <dl className="mt-6 border-t border-b border-[#e8dfd3] divide-y divide-[#e8dfd3]/70 text-sm">
              <div className="py-2.5 flex justify-between">
                <dt className="text-[#6d5c5a]">Metal & Purity</dt>
                <dd className="font-medium text-[#2b1d1d]">{product.purity}</dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-[#6d5c5a]">Approximate Weight</dt>
                <dd className="font-medium text-[#2b1d1d] tabular-nums">
                  {product.weightGrams} g
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-[#6d5c5a]">Availability</dt>
                <dd
                  className={`font-medium tabular-nums ${
                    outOfStock ? 'text-rose-700' : 'text-emerald-800'
                  }`}
                >
                  {outOfStock ? 'Out of Stock' : `${product.stock} piece(s) ready`}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              disabled={outOfStock || maxReached}
              onClick={() => {
                onAddToBag(product);
                onClose();
              }}
              className="w-full py-3.5 px-5 bg-[#832729] hover:bg-[#5d1a1c] disabled:opacity-45 text-white text-xs uppercase tracking-widest font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              {outOfStock
                ? 'Currently Out of Stock'
                : maxReached
                  ? 'Maximum Stock in Bag'
                  : 'Add to Jewellery Bag'}
            </button>
            <p className="text-xs text-center text-[#6d5c5a]">
              BIS Hallmarked · Cash on Delivery or Reserve for Araria Store Pickup
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
