import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  QrCode,
  Smartphone,
} from 'lucide-react';
import {
  getCustomerAppInstallUrl,
  isPreviewAuthHost,
} from '../hooks/usePWAInstall';

interface AppQRCodeCardProps {
  shopName?: string;
  address?: string;
  phone?: string;
  publicAppUrl?: string;
  compact?: boolean;
  allowCustomUrl?: boolean;
  onSavePublicUrl?: (url: string) => Promise<void> | void;
}

export function AppQRCodeCard({
  shopName = 'AJAY JEWELLERS',
  address = 'Khariya Basti Rd, PHED Colony, Araria, Bihar 854311',
  phone = '+91 79037 85848',
  publicAppUrl = '',
  compact = false,
  allowCustomUrl = false,
  onSavePublicUrl,
}: AppQRCodeCardProps) {
  const [appUrl, setAppUrl] = useState<string>(() => getCustomerAppInstallUrl(publicAppUrl));
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [savingUrl, setSavingUrl] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  useEffect(() => {
    setAppUrl(getCustomerAppInstallUrl(publicAppUrl));
  }, [publicAppUrl]);

  const effectiveTarget = appUrl.trim() || getCustomerAppInstallUrl(publicAppUrl);
  const previewWarning = isPreviewAuthHost(effectiveTarget);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(effectiveTarget, {
      width: 520,
      margin: 3,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#832729',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [effectiveTarget]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(effectiveTarget);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSaveCustomUrl = async () => {
    if (!onSavePublicUrl) return;
    setSavingUrl(true);
    setSaveMsg(null);
    try {
      const cleaned = appUrl.trim().replace(/\/?\?install=1$/i, '');
      await onSavePublicUrl(cleaned);
      setSaveMsg('Saved public store link for all customer QR codes.');
    } catch (err) {
      setSaveMsg(err instanceof Error ? err.message : 'Unable to save public store link.');
    } finally {
      setSavingUrl(false);
    }
  };

  const handleDownloadPoster = async () => {
    const canvas = document.createElement('canvas');
    const width = 900;
    const height = 1180;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Warm pearl silk background
    ctx.fillStyle = '#faf6f0';
    ctx.fillRect(0, 0, width, height);

    // Outer champagne gold frame
    ctx.strokeStyle = '#b88635';
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, width - 48, height - 48);

    // Top royal emerald header
    ctx.fillStyle = '#832729';
    ctx.fillRect(24, 24, width - 48, 210);

    ctx.fillStyle = '#eed7a1';
    ctx.font = 'bold 48px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(shopName.toUpperCase(), width / 2, 118);

    ctx.fillStyle = '#f7efe2';
    ctx.font = '22px sans-serif';
    ctx.fillText('FINE GOLD · CERTIFIED DIAMONDS · SAVINGS PLANS', width / 2, 168);

    ctx.fillStyle = '#832729';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText('Scan QR to Get Our Mobile App', width / 2, 310);

    ctx.fillStyle = '#6d5c5a';
    ctx.font = '23px sans-serif';
    ctx.fillText('Works on iPhone (Safari) & Android Chrome Camera', width / 2, 355);

    const qrCanvas = document.createElement('canvas');
    await QRCode.toCanvas(qrCanvas, effectiveTarget, {
      width: 500,
      margin: 3,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#832729',
        light: '#ffffff',
      },
    });

    const qrBoxX = (width - 540) / 2;
    const qrBoxY = 395;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(qrBoxX, qrBoxY, 540, 540);
    ctx.strokeStyle = '#dcc7a1';
    ctx.lineWidth = 4;
    ctx.strokeRect(qrBoxX, qrBoxY, 540, 540);
    ctx.drawImage(qrCanvas, qrBoxX + 20, qrBoxY + 20, 500, 500);

    ctx.fillStyle = '#2b1d1d';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('iPhone: Scan → Open in Safari → Share → Add to Home Screen', width / 2, 1000);
    ctx.font = '22px sans-serif';
    ctx.fillStyle = '#6d5c5a';
    ctx.fillText('Android: Scan → Open Link → Tap "Install App"', width / 2, 1040);

    ctx.fillStyle = '#832729';
    ctx.font = '20px sans-serif';
    ctx.fillText(`${address} · ${phone}`, width / 2, 1110);

    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = 'Ajay-Jewellers-App-QR.png';
    link.click();
  };

  if (compact) {
    return (
      <div className="flex flex-col items-center text-center space-y-2.5">
        <div className="p-2 bg-white border border-[#dcc7a1]">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Scan QR code to install Ajay Jewellers mobile app"
              className="w-28 h-28 object-contain"
            />
          ) : (
            <div className="w-28 h-28 bg-[#faf6f0] flex items-center justify-center">
              <QrCode className="w-8 h-8 text-[#b88635]" />
            </div>
          )}
        </div>
        <p className="text-xs text-[#6d5c5a] max-w-[210px]">
          {publicAppUrl
            ? 'Scan with iPhone or Android camera to open & install'
            : 'Scan QR (set your public store URL in Staff Settings if phones prompt to sign in)'}
        </p>
        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => void handleDownloadPoster()}
            className="text-[#832729] underline underline-offset-4 hover:text-[#b88635] cursor-pointer"
          >
            Download QR
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="text-[#832729] underline underline-offset-4 hover:text-[#b88635] cursor-pointer"
          >
            {copied ? 'Copied Link' : 'Copy Link'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#e8dfd3] p-6 space-y-4">
      <div className="flex flex-col sm:flex-row items-center gap-6">
        <div className="p-3 bg-[#faf6f0] border border-[#dcc7a1] shrink-0">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Ajay Jewellers Customer App QR Code"
              className="w-44 h-44 object-contain bg-white"
            />
          ) : (
            <div className="w-44 h-44 bg-white flex items-center justify-center">
              <QrCode className="w-10 h-10 text-[#b88635]" />
            </div>
          )}
        </div>

        <div className="flex-1 space-y-3 text-left">
          <div className="flex items-center gap-2 text-[#832729]">
            <Smartphone className="w-4 h-4 text-[#b88635]" />
            <h3 className="font-display text-xl">Customer App QR Code</h3>
          </div>
          <p className="text-sm text-[#6d5c5a] leading-relaxed">
            Print or display this QR code at your {address} counter. Customers scan with
            their iPhone or Android camera to open the storefront and add Ajay Jewellers to their
            Home Screen.
          </p>

          {previewWarning && (
            <div className="bg-[#faf6f0] border border-[#dcc7a1] px-3.5 py-2.5 text-xs text-[#2b1d1d] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-[#956a25] shrink-0 mt-0.5" />
              <span>
                This QR currently uses your Dev Preview link (opens on devices signed into your
                account). To let any customer phone scan and open without login,{' '}
                <strong>Publish</strong> your app or save your custom website URL below.
              </span>
            </div>
          )}

          {allowCustomUrl && (
            <div className="space-y-2">
              <label className="block text-xs text-[#6d5c5a] space-y-1">
                <span>Published or Custom Store URL Encoded in Customer QR</span>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={appUrl}
                    onChange={(e) => {
                      setAppUrl(e.target.value);
                      setSaveMsg(null);
                    }}
                    placeholder="https://ajayjewellers.in"
                    className="flex-1 px-3 py-2 bg-[#faf6f0] border border-[#e8dfd3] text-xs font-mono text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                  />
                  {onSavePublicUrl && (
                    <button
                      type="button"
                      disabled={savingUrl}
                      onClick={() => void handleSaveCustomUrl()}
                      className="px-4 py-2 bg-[#b88635] hover:bg-[#956a25] disabled:opacity-50 text-white text-xs uppercase tracking-widest whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {savingUrl ? 'Saving...' : 'Save URL'}
                    </button>
                  )}
                </div>
              </label>
              {saveMsg && <p className="text-xs text-[#832729]">{saveMsg}</p>}
            </div>
          )}

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void handleDownloadPoster()}
              className="px-4 py-2.5 bg-[#832729] hover:bg-[#5d1a1c] text-white text-xs uppercase tracking-widest flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Printable QR (PNG)</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="px-4 py-2.5 border border-[#e8dfd3] hover:border-[#b88635] text-[#2b1d1d] text-xs uppercase tracking-widest flex items-center gap-2 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy App Link</span>
                </>
              )}
            </button>
            <a
              href={effectiveTarget}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 border border-[#e8dfd3] hover:border-[#b88635] text-[#832729] text-xs uppercase tracking-widest flex items-center gap-2 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Test Link</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
