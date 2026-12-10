import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Link as LinkIcon, Upload, CheckCircle2, RotateCcw } from 'lucide-react';
import type { JewelleryCategory, Product } from '../types';
import { formatINR } from '../utils/format';
import { JewelleryMedia } from './JewelleryMedia';

interface UploaderViewProps {
  token: string;
  products: Product[];
  editingProduct: Product | null;
  onClearEdit: () => void;
  onSelectForEdit: (product: Product) => void;
  onSessionExpired?: () => void;
}

export function UploaderView({
  token,
  products,
  editingProduct,
  onClearEdit,
  onSelectForEdit,
  onSessionExpired,
}: UploaderViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState<JewelleryCategory>('gold');
  const [type, setType] = useState('Gold Necklace');
  const [purity, setPurity] = useState('22K');
  const [weightGrams, setWeightGrams] = useState('12.5');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('3');
  const [featured, setFeatured] = useState(true);
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');

  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (editingProduct) {
      setName(editingProduct.name);
      setSku(editingProduct.sku);
      setCategory(editingProduct.category);
      setType(editingProduct.type);
      setPurity(editingProduct.purity);
      setWeightGrams(String(editingProduct.weightGrams));
      setPrice(String(editingProduct.price));
      setStock(String(editingProduct.stock));
      setFeatured(editingProduct.featured);
      setImageUrl(editingProduct.imageUrl);
      setDescription(editingProduct.description);
      setFeedback(null);
    }
  }, [editingProduct]);

  function resetForm() {
    setName('');
    setSku('');
    setCategory('gold');
    setType('Gold Necklace');
    setPurity('22K');
    setWeightGrams('12.5');
    setPrice('');
    setStock('3');
    setFeatured(true);
    setImageUrl('');
    setDescription('');
    onClearEdit();
  }

  async function uploadFile(file: File) {
    if (!file.type.match(/^image\/(jpeg|jpg|png|webp)$/i)) {
      setFeedback({ type: 'err', text: 'Please select a JPG, PNG, or WEBP image file.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({ type: 'err', text: 'Image must be 5 MB or smaller.' });
      return;
    }

    setUploadingImage(true);
    setFeedback(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          filename: file.name.replace(/\.[^.]+$/, ''),
          dataUrl,
        }),
      });
      if (res.status === 401) {
        onSessionExpired?.();
        throw new Error('Staff session expired. Please sign in again.');
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      setImageUrl(data.url as string);
      setFeedback({ type: 'ok', text: 'Photo uploaded and linked to listing.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to upload photo.',
      });
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    const payload = {
      name: name.trim(),
      sku: sku.trim(),
      category,
      type: type.trim(),
      purity: purity.trim(),
      weightGrams: Number(weightGrams) || 0,
      price: Number(price) || 0,
      stock: Number(stock) || 0,
      featured,
      imageUrl: imageUrl.trim(),
      description: description.trim(),
    };

    try {
      const url = editingProduct ? `/api/products/${editingProduct.id}` : '/api/products';
      const method = editingProduct ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        onSessionExpired?.();
        throw new Error('Staff session expired. Please sign in again.');
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save jewellery item.');

      setFeedback({
        type: 'ok',
        text: editingProduct
          ? `Updated "${data.name}" live on the storefront.`
          : `Published "${data.name}" live to the Ajay Jewellers storefront.`,
      });
      resetForm();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to publish product.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  const parsedPrice = Number(price) || 0;
  const parsedWeight = Number(weightGrams) || 0;
  const parsedStock = Math.max(0, Math.floor(Number(stock) || 0));

  return (
    <div className="space-y-8">
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Upload & Listing Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-[#e8dfd3] p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-[#e8dfd3] pb-4">
            <div>
              <h2 className="font-display text-2xl text-[#832729]">
                {editingProduct ? `Edit Piece: ${editingProduct.name}` : 'Upload New Jewellery Piece'}
              </h2>
              <p className="text-xs text-[#6d5c5a] mt-0.5">
                Changes publish instantaneously to the live storefront catalog
              </p>
            </div>
            {editingProduct && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-1.5 border border-[#e8dfd3] text-xs text-[#2b1d1d] hover:bg-[#faf6f0] flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                New Piece
              </button>
            )}
          </div>

          {/* Photo Dropzone + URL */}
          <div className="space-y-3">
            <span className="block text-xs font-medium text-[#2b1d1d]">
              Product Photograph (Upload File or Paste Image URL)
            </span>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void uploadFile(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border border-dashed p-5 text-center cursor-pointer transition-colors ${
                dragActive
                  ? 'border-[#832729] bg-[#f7efe2]/50'
                  : 'border-[#dcc7a1] bg-[#faf6f0] hover:border-[#b88635]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadFile(file);
                  e.target.value = '';
                }}
              />
              <div className="flex flex-col items-center gap-2">
                {uploadingImage ? (
                  <Upload className="w-6 h-6 text-[#b88635] animate-bounce" />
                ) : (
                  <ImagePlus className="w-6 h-6 text-[#832729]" />
                )}
                <p className="text-sm font-medium text-[#2b1d1d]">
                  {uploadingImage
                    ? 'Uploading image to Ajay Jewellers server...'
                    : 'Drop product photo here or click to browse'}
                </p>
                <p className="text-xs text-[#6d5c5a]">JPG, PNG, or WEBP up to 5 MB</p>
              </div>
            </div>

            <div className="relative">
              <LinkIcon className="w-4 h-4 text-[#6d5c5a] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Or paste an image URL / path (e.g. /uploads/... or https://...)"
                className="w-full pl-9 pr-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block text-xs text-[#6d5c5a] space-y-1">
              <span>Jewellery Name *</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Kundan Choker Necklace"
                className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
              />
            </label>
            <label className="block text-xs text-[#6d5c5a] space-y-1">
              <span>SKU Code (Auto if blank)</span>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="e.g. AJ-GN-402"
                className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm font-mono text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
              />
            </label>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <label className="block text-xs text-[#6d5c5a] space-y-1">
              <span>Category *</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as JewelleryCategory)}
                className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
              >
                <option value="gold">Gold</option>
                <option value="diamond">Diamond</option>
                <option value="silver">Silver</option>
                <option value="bridal">Bridal</option>
              </select>
            </label>
            <label className="block text-xs text-[#6d5c5a] space-y-1">
              <span>Piece Type</span>
              <input
                type="text"
                value={type}
                onChange={(e) => setType(e.target.value)}
                placeholder="e.g. Gold Necklace"
                className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
              />
            </label>
            <label className="block text-xs text-[#6d5c5a] space-y-1">
              <span>Purity / Karat</span>
              <select
                value={purity}
                onChange={(e) => setPurity(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
              >
                <option value="22K">22K (916)</option>
                <option value="24K">24K (999)</option>
                <option value="18K">18K (750)</option>
                <option value="925 Silver">925 Sterling Silver</option>
              </select>
            </label>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <label className="block text-xs text-[#6d5c5a] space-y-1">
              <span>Weight (grams)</span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={weightGrams}
                onChange={(e) => setWeightGrams(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm tabular-nums text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
              />
            </label>
            <label className="block text-xs text-[#6d5c5a] space-y-1">
              <span>Price (₹ INR) *</span>
              <input
                type="number"
                min="1"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="e.g. 145000"
                className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm tabular-nums text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
              />
            </label>
            <label className="block text-xs text-[#6d5c5a] space-y-1">
              <span>Stock Quantity *</span>
              <input
                type="number"
                min="0"
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm tabular-nums text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
              />
            </label>
          </div>

          <label className="block text-xs text-[#6d5c5a] space-y-1">
            <span>Craftsmanship Description</span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe metal hallmarking, gemstone details, and occasion..."
              className="w-full px-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
            />
          </label>

          <label className="flex items-center gap-2.5 text-sm text-[#2b1d1d] cursor-pointer">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="accent-[#832729] w-4 h-4"
            />
            <span>Feature in main storefront showcase</span>
          </label>

          {feedback && (
            <div
              className={`px-3.5 py-2.5 text-xs border flex items-center gap-2 ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {feedback.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{feedback.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || uploadingImage}
            className="w-full py-3.5 bg-[#832729] hover:bg-[#5d1a1c] disabled:opacity-50 text-white text-xs uppercase tracking-[0.16em] transition-colors cursor-pointer"
          >
            {submitting
              ? 'Saving...'
              : editingProduct
                ? 'Save Changes to Storefront'
                : 'Publish Piece to Storefront'}
          </button>
        </form>

        {/* Live Storefront Card Preview */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-[#e8dfd3] p-6">
            <p className="text-xs uppercase tracking-[0.16em] text-[#6d5c5a] mb-4">
              Live Storefront Card Preview
            </p>
            <div className="border border-[#e8dfd3] bg-white">
              <div className="aspect-[4/3] bg-[#faf6f0] border-b border-[#e8dfd3] overflow-hidden">
                <JewelleryMedia
                  src={imageUrl}
                  alt={name || 'Jewellery preview'}
                  category={category}
                />
              </div>
              <div className="p-5">
                <div className="text-xs text-[#6d5c5a] flex items-center gap-1.5">
                  <span>{purity}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{parsedWeight}g</span>
                  <span aria-hidden="true">·</span>
                  <span className={parsedStock <= 0 ? 'text-rose-700' : 'text-emerald-800'}>
                    {parsedStock <= 0 ? 'Out of stock' : `${parsedStock} in stock`}
                  </span>
                </div>
                <h3 className="font-display text-lg text-[#2b1d1d] mt-1.5 truncate">
                  {name || 'New Jewellery Piece'}
                </h3>
                <div className="mt-4 pt-3 border-t border-[#e8dfd3]/70 flex items-center justify-between">
                  <span className="text-base font-semibold text-[#956a25] tabular-nums">
                    {parsedPrice > 0 ? formatINR(parsedPrice) : '₹0'}
                  </span>
                  <span className="px-4 py-2 bg-[#832729] text-white text-xs uppercase tracking-widest">
                    Add to Bag
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#e8dfd3] p-5">
            <h3 className="font-display text-lg text-[#2b1d1d] mb-3">
              Recent Showroom Listings ({products.length})
            </h3>
            <div className="divide-y divide-[#e8dfd3] max-h-72 overflow-y-auto">
              {products.map((prod) => (
                <div key={prod.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#2b1d1d] truncate">{prod.name}</p>
                    <p className="text-xs text-[#6d5c5a] tabular-nums">
                      {prod.sku} · {formatINR(prod.price)} · Stock: {prod.stock}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectForEdit(prod)}
                    className="px-3 py-1.5 border border-[#e8dfd3] hover:border-[#b88635] text-xs text-[#832729] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
