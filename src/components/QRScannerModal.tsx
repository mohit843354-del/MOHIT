import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  ExternalLink,
  ImageUp,
  QrCode,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type { Product } from '../types';
import { parseScannedQR, type ParsedQRResult } from '../utils/qrParser';

interface QRScannerModalProps {
  open: boolean;
  onClose: () => void;
  modeHint?: 'all' | 'product' | 'policy' | 'order';
  products: Product[];
  onNavigateProduct: (product: Product) => void;
  onNavigatePolicy: (policyCodeOrPhone: string) => void;
  onNavigateOrder: (orderIdOrPhone: string) => void;
  onOpenInstall?: () => void;
}

export function QRScannerModal({
  open,
  onClose,
  modeHint = 'all',
  products,
  onNavigateProduct,
  onNavigatePolicy,
  onNavigateOrder,
  onOpenInstall,
}: QRScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameScanRef = useRef<number>(0);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraState, setCameraState] = useState<'starting' | 'active' | 'unavailable'>('starting');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [scanFeedback, setScanFeedback] = useState<string | null>(null);
  const [pendingResult, setPendingResult] = useState<ParsedQRResult | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const handleDecodedRaw = useCallback(
    (rawText: string) => {
      const parsed = parseScannedQR(rawText, products);
      setScanFeedback(null);

      if (parsed.kind === 'product') {
        if (parsed.product) {
          stopCamera();
          onNavigateProduct(parsed.product);
          onClose();
          return;
        }
        setPendingResult(parsed);
        setScanFeedback(
          `Product SKU "${parsed.query}" was scanned, but no matching piece is currently in the catalog.`
        );
        return;
      }

      if (parsed.kind === 'policy') {
        stopCamera();
        onNavigatePolicy(parsed.policyCode);
        onClose();
        return;
      }

      if (parsed.kind === 'order') {
        stopCamera();
        onNavigateOrder(parsed.orderId);
        onClose();
        return;
      }

      if (parsed.kind === 'install') {
        stopCamera();
        onClose();
        onOpenInstall?.();
        return;
      }

      if (parsed.kind === 'phone' || parsed.kind === 'url' || parsed.kind === 'unknown') {
        setPendingResult(parsed);
      }
    },
    [products, stopCamera, onNavigateProduct, onNavigatePolicy, onNavigateOrder, onOpenInstall, onClose]
  );

  useEffect(() => {
    if (!open) {
      stopCamera();
      setPendingResult(null);
      setScanFeedback(null);
      setCameraError(null);
      return;
    }

    let cancelled = false;

    async function startCamera() {
      setCameraState('starting');
      setCameraError(null);
      setPendingResult(null);
      setScanFeedback(null);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraState('unavailable');
        setCameraError(
          'Live camera preview is not supported in this browser. Upload a QR photo or enter a code below.'
        );
        return;
      }

      try {
        stopCamera();
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraState('active');

        const scanLoop = (timestamp: number) => {
          if (cancelled) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (
            video &&
            canvas &&
            video.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA &&
            timestamp - lastFrameScanRef.current > 100
          ) {
            lastFrameScanRef.current = timestamp;
            const vw = video.videoWidth;
            const vh = video.videoHeight;
            if (vw > 0 && vh > 0) {
              const scale = Math.min(1, 720 / Math.max(vw, vh));
              const cw = Math.round(vw * scale);
              const ch = Math.round(vh * scale);
              if (canvas.width !== cw || canvas.height !== ch) {
                canvas.width = cw;
                canvas.height = ch;
              }
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(video, 0, 0, cw, ch);
                const imageData = ctx.getImageData(0, 0, cw, ch);
                const code = jsQR(imageData.data, cw, ch, {
                  inversionAttempts: 'attemptBoth',
                });
                if (code?.data) {
                  handleDecodedRaw(code.data);
                  return;
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanLoop);
        };

        rafRef.current = requestAnimationFrame(scanLoop);
      } catch (err) {
        if (cancelled) return;
        setCameraState('unavailable');
        const msg =
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Camera permission was blocked. Allow camera access in browser settings, or upload a QR photo below.'
            : 'Unable to access camera on this device. You can upload a QR image or type the SKU / Policy code below.';
        setCameraError(msg);
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, facingMode, stopCamera, handleDecodedRaw]);

  const handleUploadQrImage = (file: File | null) => {
    if (!file) return;
    setScanFeedback(null);
    setPendingResult(null);

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        setScanFeedback('Could not read the selected image file.');
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const offscreen = document.createElement('canvas');
        offscreen.width = w;
        offscreen.height = h;
        const ctx = offscreen.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const code = jsQR(imageData.data, w, h, {
          inversionAttempts: 'attemptBoth',
        });
        if (code?.data) {
          handleDecodedRaw(code.data);
        } else {
          setScanFeedback(
            'No clear QR code was detected in that photo. Try a sharper image with white space around the QR.'
          );
        }
      };
      img.onerror = () => {
        setScanFeedback('Unable to load that image file.');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  if (!open) return null;

  const headingByMode =
    modeHint === 'product'
      ? 'Scan Jewellery Tag QR'
      : modeHint === 'policy'
        ? 'Scan Gold Savings Policy QR'
        : modeHint === 'order'
          ? 'Scan Order Receipt QR'
          : 'Scan Ajay Jewellers QR';

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div
        className="w-full max-w-lg bg-[#faf6f0] border border-[#e8dfd3] my-auto overflow-hidden"
        role="dialog"
        aria-label={headingByMode}
      >
        {/* Top Modal Header */}
        <div className="bg-[#832729] text-[#f7efe2] px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-[#eed7a1] shrink-0" />
            <div>
              <h2 className="font-display text-xl font-semibold text-white leading-tight">
                {headingByMode}
              </h2>
              <p className="text-xs text-[#f7efe2]/80">
                Point camera at a jewellery SKU tag, policy pass, or order QR
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#f7efe2]/80 hover:text-white transition-colors cursor-pointer"
            aria-label="Close QR scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Live Camera Viewport */}
          <div className="relative aspect-[4/3] bg-[#431214] border border-[#dcc7a1] overflow-hidden flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`w-full h-full object-cover ${cameraState === 'active' ? 'opacity-100' : 'opacity-25'}`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* Viewfinder Corner Framing */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="w-48 h-48 sm:w-56 sm:h-56 relative">
                <span className="absolute top-0 left-0 w-7 h-7 border-t-2 border-l-2 border-[#eed7a1]" />
                <span className="absolute top-0 right-0 w-7 h-7 border-t-2 border-r-2 border-[#eed7a1]" />
                <span className="absolute bottom-0 left-0 w-7 h-7 border-b-2 border-l-2 border-[#eed7a1]" />
                <span className="absolute bottom-0 right-0 w-7 h-7 border-b-2 border-r-2 border-[#eed7a1]" />
              </div>
            </div>

            {cameraState === 'starting' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-[#f7efe2] text-xs gap-2 px-6 text-center">
                <Camera className="w-6 h-6 text-[#eed7a1]" />
                <span>Starting camera viewfinder...</span>
              </div>
            )}

            {cameraState === 'unavailable' && cameraError && (
              <div className="absolute inset-0 bg-[#431214]/90 flex flex-col items-center justify-center text-center p-6 space-y-3">
                <Camera className="w-7 h-7 text-[#eed7a1]" />
                <p className="text-xs sm:text-sm text-[#f7efe2] leading-relaxed max-w-xs">
                  {cameraError}
                </p>
              </div>
            )}

            {cameraState === 'active' && (
              <button
                type="button"
                onClick={() => setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))}
                className="absolute bottom-3 right-3 px-3 py-1.5 bg-[#832729]/90 hover:bg-[#5d1a1c] border border-[#b88635]/60 text-white text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Flip Camera</span>
              </button>
            )}
          </div>

          {/* Scan Feedback / Actionable Result */}
          {scanFeedback && (
            <div className="bg-white border border-rose-300 px-4 py-3 text-xs text-rose-800 space-y-2">
              <p>{scanFeedback}</p>
            </div>
          )}

          {pendingResult?.kind === 'phone' && (
            <div className="bg-white border border-[#dcc7a1] p-4 space-y-3">
              <p className="text-xs text-[#6d5c5a]">
                Detected mobile number{' '}
                <strong className="font-mono text-[#832729]">{pendingResult.digits10}</strong>.
                Choose what to look up:
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    onNavigatePolicy(pendingResult.digits10);
                    onClose();
                  }}
                  className="py-2 bg-[#832729] hover:bg-[#5d1a1c] text-white text-xs uppercase tracking-widest cursor-pointer"
                >
                  Check Policy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    onNavigateOrder(pendingResult.digits10);
                    onClose();
                  }}
                  className="py-2 border border-[#e8dfd3] hover:border-[#b88635] text-[#2b1d1d] text-xs uppercase tracking-widest cursor-pointer"
                >
                  Track Order
                </button>
              </div>
            </div>
          )}

          {pendingResult?.kind === 'url' && (
            <div className="bg-white border border-[#dcc7a1] p-4 space-y-2.5">
              <p className="text-xs text-[#6d5c5a]">Scanned Web Link:</p>
              <p className="text-xs font-mono text-[#2b1d1d] break-all bg-[#faf6f0] p-2 border border-[#e8dfd3]">
                {pendingResult.url}
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={pendingResult.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-[#832729] hover:bg-[#5d1a1c] text-white text-xs uppercase tracking-widest inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Link</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPendingResult(null)}
                  className="px-4 py-2 border border-[#e8dfd3] text-xs uppercase tracking-widest text-[#2b1d1d] cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {pendingResult?.kind === 'unknown' && pendingResult.raw && (
            <div className="bg-white border border-[#e8dfd3] p-4 space-y-2">
              <p className="text-xs text-[#6d5c5a]">
                Scanned text did not match an Ajay Jewellers SKU, policy code, or order:
              </p>
              <p className="text-xs font-mono text-[#2b1d1d] break-all bg-[#faf6f0] p-2 border border-[#e8dfd3]">
                {pendingResult.raw}
              </p>
            </div>
          )}

          {/* QR Image Upload Fallback + Manual Code Lookup */}
          <div className="grid sm:grid-cols-2 gap-3 pt-1">
            <label className="flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-[#e8dfd3] hover:border-[#b88635] text-xs uppercase tracking-widest text-[#832729] cursor-pointer transition-colors">
              <ImageUp className="w-4 h-4 text-[#b88635]" />
              <span>Upload QR Photo</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  handleUploadQrImage(file);
                  e.target.value = '';
                }}
              />
            </label>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 border border-[#e8dfd3] bg-white hover:border-[#b88635] text-xs uppercase tracking-widest text-[#2b1d1d] cursor-pointer transition-colors"
            >
              Close Scanner
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!manualInput.trim()) return;
              handleDecodedRaw(manualInput);
            }}
            className="bg-white border border-[#e8dfd3] p-4 space-y-2.5"
          >
            <label className="block text-xs text-[#6d5c5a]">
              Or enter SKU, Policy Code, or Order ID manually
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#6d5c5a] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="AJ-GR-101 or AJ POLICY 001 or AJ-1042"
                  className="w-full pl-8 pr-3 py-2 bg-[#faf6f0] border border-[#e8dfd3] text-xs text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                />
              </div>
              <button
                type="submit"
                disabled={!manualInput.trim()}
                className="px-4 py-2 bg-[#b88635] hover:bg-[#956a25] disabled:opacity-50 text-white text-xs uppercase tracking-widest cursor-pointer shrink-0"
              >
                Open
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
