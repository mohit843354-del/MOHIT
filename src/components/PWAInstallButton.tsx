import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  PlusSquare,
  QrCode,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import {
  getPublicAppBaseUrl,
  useOnlineStatus,
  usePWAInstall,
} from '../hooks/usePWAInstall';
import { AppQRCodeCard } from './AppQRCode';

interface PWAInstallButtonProps {
  variant?: 'header' | 'menu' | 'footer';
  publicAppUrl?: string;
  onAction?: () => void;
  onOpenScanner?: () => void;
}

export function PWAInstallButton({
  variant = 'header',
  publicAppUrl,
  onAction,
  onOpenScanner,
}: PWAInstallButtonProps) {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isIOSSafari,
    isIOSInAppBrowser,
    isInIframe,
    launchedFromQR,
    install,
    confirmManualInstall,
  } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedSafariLink, setCopiedSafariLink] = useState(false);

  useEffect(() => {
    if (variant === 'header' && launchedFromQR && !isInstalled) {
      setGuideOpen(true);
    }
  }, [variant, launchedFromQR, isInstalled]);

  useEffect(() => {
    if (variant !== 'header' || isInstalled) return;
    const onOpenGuide = () => {
      if (isInstallable && !isInIframe) {
        void install();
      } else {
        setGuideOpen(true);
      }
    };
    window.addEventListener('ajay:open-install-guide', onOpenGuide);
    return () => window.removeEventListener('ajay:open-install-guide', onOpenGuide);
  }, [variant, isInstalled, isInstallable, isInIframe, install]);

  if (isInstalled) {
    return null;
  }

  const directAppUrl = getPublicAppBaseUrl(publicAppUrl) || '/';

  const handleClick = async () => {
    onAction?.();
    if (isInstallable && !isInIframe) {
      await install();
      return;
    }
    setGuideOpen(true);
  };

  const handleCopyForSafari = async () => {
    try {
      await navigator.clipboard.writeText(directAppUrl);
      setCopiedSafariLink(true);
      setTimeout(() => setCopiedSafariLink(false), 2000);
    } catch {
      setCopiedSafariLink(false);
    }
  };

  const buttonLabel = isInstallable ? 'Install App' : isIOS ? 'Add to iPhone' : 'Get App / QR';

  const buttonNode =
    variant === 'header' ? (
      <button
        type="button"
        onClick={() => void handleClick()}
        className="px-3 py-2 border border-[#b88635] text-[#832729] hover:bg-[#b88635] hover:text-white text-xs uppercase tracking-widest flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="Install mobile app or view customer QR code"
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5" />
        ) : (
          <QrCode className="w-3.5 h-3.5" />
        )}
        <span className="hidden sm:inline">{buttonLabel}</span>
      </button>
    ) : variant === 'menu' ? (
      <button
        type="button"
        onClick={() => void handleClick()}
        className="py-1.5 text-left uppercase tracking-[0.14em] text-[#956a25] font-semibold flex items-center gap-2 cursor-pointer"
      >
        <Smartphone className="w-4 h-4" />
        <span>{isIOS ? 'Add to iPhone Home Screen' : 'Get Mobile App & QR Code'}</span>
      </button>
    ) : (
      <button
        type="button"
        onClick={() => void handleClick()}
        className="underline underline-offset-4 hover:text-[#eed7a1] cursor-pointer"
      >
        {isIOS ? 'Install on iPhone / iPad' : 'Get App & QR Code'}
      </button>
    );

  return (
    <>
      {buttonNode}

      {guideOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 text-left overflow-y-auto">
          <div className="bg-white border border-[#e8dfd3] w-full max-w-lg p-6 relative space-y-5 my-auto max-h-[92vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="absolute right-4 top-4 p-1 text-[#6d5c5a] hover:text-[#2b1d1d] cursor-pointer"
              aria-label="Close install instructions"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 pr-6">
              <img
                src="/pwa-192x192.png"
                alt="Ajay Jewellers app icon"
                className="w-12 h-12 object-cover border border-[#e8dfd3] shrink-0"
              />
              <div>
                <h3 className="font-display text-xl text-[#832729]">Get Ajay Jewellers App</h3>
                <p className="text-xs text-[#6d5c5a]">
                  Works directly on iPhone, iPad, Android &amp; Desktop — no App Store download needed
                </p>
              </div>
            </div>

            {isIOS ? (
              <div className="bg-[#faf6f0] border border-[#e8dfd3] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs uppercase tracking-widest text-[#832729] font-semibold">
                    Install on iPhone / iPad (iOS)
                  </p>
                  <span className="text-[11px] text-[#6d5c5a]">Safari Required</span>
                </div>

                {(isInIframe || isIOSInAppBrowser || !isIOSSafari) && (
                  <div className="bg-white border border-[#dcc7a1] p-3 space-y-2 text-xs text-[#2b1d1d]">
                    <p>
                      Apple iPhone/iPad only installs web apps from <strong>Safari</strong> (not
                      from preview frames or WhatsApp/Chrome browsers). Open the direct link in
                      Safari first:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={directAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 bg-[#832729] hover:bg-[#5d1a1c] text-white text-xs uppercase tracking-widest inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open Direct App Link</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopyForSafari()}
                        className="px-3 py-2 border border-[#e8dfd3] bg-[#faf6f0] text-[#2b1d1d] text-xs uppercase tracking-widest inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedSafariLink ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Link for Safari</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <ol className="text-sm text-[#2b1d1d] space-y-2.5">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 bg-[#832729] text-white text-xs flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <span>
                      Open this link in <strong>Safari</strong> on your iPhone or iPad.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 bg-[#832729] text-white text-xs flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <span>
                      Tap the <strong>Share</strong> icon{' '}
                      <Share className="inline w-3.5 h-3.5 text-[#832729] mx-0.5 -mt-0.5" /> in
                      Safari&apos;s toolbar.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 bg-[#832729] text-white text-xs flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </span>
                    <span>
                      Scroll down and tap{' '}
                      <strong>
                        <PlusSquare className="inline w-3.5 h-3.5 text-[#832729] mr-1 -mt-0.5" />
                        Add to Home Screen
                      </strong>
                      , then tap <strong>Add</strong>.
                    </span>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="bg-[#faf6f0] border border-[#e8dfd3] p-4 space-y-3 text-sm text-[#2b1d1d]">
                <p className="text-xs uppercase tracking-widest text-[#832729] font-semibold">
                  Install on Android, Windows &amp; Mac
                </p>
                {isInstallable ? (
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="w-full py-2.5 bg-[#832729] hover:bg-[#5d1a1c] text-white text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Install App Now</span>
                  </button>
                ) : (
                  <div className="space-y-2.5 text-xs text-[#6d5c5a]">
                    <p className="text-[#2b1d1d]">
                      On Android Chrome, tap <strong>⋮ Menu → Add to Home screen</strong> (or{' '}
                      <strong>Install app</strong>). On iPhone, scan the QR below and open in{' '}
                      <strong>Safari → Share → Add to Home Screen</strong>.
                    </p>
                    <a
                      href={directAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#832729] hover:bg-[#5d1a1c] text-white text-xs uppercase tracking-widest transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open App in New Tab</span>
                    </a>
                  </div>
                )}
              </div>
            )}

            <div className="border-t border-[#e8dfd3] pt-4">
              <AppQRCodeCard publicAppUrl={publicAppUrl} />
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              {!isInstallable && (
                <button
                  type="button"
                  onClick={() => {
                    confirmManualInstall();
                    setGuideOpen(false);
                  }}
                  className="flex-1 py-2.5 bg-[#832729] hover:bg-[#5d1a1c] text-white text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>I&apos;ve Added It to Home Screen</span>
                </button>
              )}
              {onOpenScanner && (
                <button
                  type="button"
                  onClick={() => {
                    setGuideOpen(false);
                    onOpenScanner();
                  }}
                  className="flex-1 py-2.5 bg-[#b88635] hover:bg-[#956a25] text-white text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Scan Product / Policy QR</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="flex-1 py-2.5 border border-[#e8dfd3] text-xs uppercase tracking-widest text-[#2b1d1d] hover:border-[#b88635] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 bg-[#832729] border border-[#b88635] text-[#f7efe2] px-3.5 py-2 text-xs shadow-lg">
      <WifiOff className="w-3.5 h-3.5 text-[#eed7a1]" />
      <span>Offline Mode — Showing cached jewellery &amp; rates</span>
    </div>
  );
}
