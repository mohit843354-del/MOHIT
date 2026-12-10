import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DEVICE_ID_STORAGE_KEY = 'ajay_device_id_v1';
const APP_DOWNLOADED_KEY = 'ajay_app_downloaded_v1';

export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'server-device';
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.length >= 6) return existing;
    const created =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? `dev-${crypto.randomUUID().slice(0, 12)}`
        : `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return `dev-${Date.now().toString(36)}`;
  }
}

function detectPlatformLabel(): string {
  if (typeof navigator === 'undefined') return 'Web';
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return 'iOS App';
  if (/android/.test(ua)) return 'Android App';
  if (/mac/.test(ua)) return 'macOS Web';
  if (/win/.test(ua)) return 'Windows Web';
  return 'Mobile Web';
}

export async function reportAppDownload(params: {
  deviceId: string;
  isStandalone: boolean;
  customerPhone?: string;
  customerName?: string;
}) {
  try {
    await fetch('/api/app-installs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: params.deviceId,
        platform: detectPlatformLabel(),
        isStandalone: params.isStandalone,
        customerPhone: params.customerPhone,
        customerName: params.customerName,
      }),
    });
  } catch {
    // non-fatal background telemetry
  }
}

export function normalizePublicBaseUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function getPublicAppBaseUrl(preferredPublicUrl?: string): string {
  const configured = normalizePublicBaseUrl(preferredPublicUrl);
  if (configured) return configured;
  if (typeof window === 'undefined') return '';
  return window.location.origin;
}

export function isPreviewAuthHost(urlStr: string): boolean {
  try {
    const host = new URL(urlStr).hostname.toLowerCase();
    return (
      host.startsWith('ais-dev-') ||
      host === 'localhost' ||
      host === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

export function getCustomerAppInstallUrl(preferredPublicUrl?: string): string {
  const base = getPublicAppBaseUrl(preferredPublicUrl);
  return base ? `${base}/?install=1` : '/?install=1';
}

export function getProductDeepLinkUrl(sku: string, preferredPublicUrl?: string): string {
  const base = getPublicAppBaseUrl(preferredPublicUrl);
  const query = `?sku=${encodeURIComponent(sku)}`;
  return base ? `${base}/${query}` : `/${query}`;
}

export function getPolicyDeepLinkUrl(policyId: string, preferredPublicUrl?: string): string {
  const base = getPublicAppBaseUrl(preferredPublicUrl);
  const query = `?policy=${encodeURIComponent(policyId)}`;
  return base ? `${base}/${query}` : `/${query}`;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [deviceId] = useState<string>(() => getOrCreateDeviceId());
  const [isInstalled, setIsInstalled] = useState(false);
  const [isStandaloneApp, setIsStandaloneApp] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isIOSSafari, setIsIOSSafari] = useState(false);
  const [isIOSInAppBrowser, setIsIOSInAppBrowser] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);
  const [launchedFromQR, setLaunchedFromQR] = useState(false);

  useEffect(() => {
    const standaloneMode =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    const savedInstalledFlag = (() => {
      try {
        return localStorage.getItem(APP_DOWNLOADED_KEY) === '1';
      } catch {
        return false;
      }
    })();

    setIsStandaloneApp(standaloneMode);
    setIsInstalled(standaloneMode || savedInstalledFlag);

    if (standaloneMode) {
      try {
        localStorage.setItem(APP_DOWNLOADED_KEY, '1');
      } catch {
        // ignore storage errors
      }
      void reportAppDownload({
        deviceId,
        isStandalone: true,
      });
    }

    const userAgent = window.navigator.userAgent.toLowerCase();
    const isTouchMac =
      userAgent.includes('macintosh') &&
      typeof navigator.maxTouchPoints === 'number' &&
      navigator.maxTouchPoints > 1;
    const isIOSDevice = /iphone|ipad|ipod/.test(userAgent) || isTouchMac;
    setIsIOS(isIOSDevice);

    const isInApp =
      isIOSDevice && /(fban|fbav|instagram|whatsapp|line|wv)/.test(userAgent);
    const isNonSafariIOS =
      isIOSDevice && /(crios|fxios|edgios|opios|gsa)/.test(userAgent);
    const safariDetected =
      isIOSDevice && /safari/.test(userAgent) && !isInApp && !isNonSafariIOS;

    setIsIOSInAppBrowser(isInApp);
    setIsIOSSafari(safariDetected);

    try {
      setIsInIframe(window.self !== window.top);
    } catch {
      setIsInIframe(true);
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get('install') === '1' && !standaloneMode) {
      setLaunchedFromQR(true);
      params.delete('install');
      const remaining = params.toString();
      const nextUrl = `${window.location.pathname}${remaining ? `?${remaining}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      try {
        localStorage.setItem(APP_DOWNLOADED_KEY, '1');
      } catch {
        // ignore storage errors
      }
      void reportAppDownload({
        deviceId,
        isStandalone: false,
      });
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [deviceId]);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      try {
        localStorage.setItem(APP_DOWNLOADED_KEY, '1');
      } catch {
        // ignore storage errors
      }
      void reportAppDownload({
        deviceId,
        isStandalone: false,
      });
      return true;
    }
    return false;
  };

  const confirmManualInstall = () => {
    setIsInstalled(true);
    try {
      localStorage.setItem(APP_DOWNLOADED_KEY, '1');
    } catch {
      // ignore storage errors
    }
    void reportAppDownload({
      deviceId,
      isStandalone: false,
    });
  };

  return {
    deviceId,
    isInstallable: !!deferredPrompt,
    isInstalled,
    isStandaloneApp,
    isIOS,
    isIOSSafari,
    isIOSInAppBrowser,
    isInIframe,
    launchedFromQR,
    install,
    confirmManualInstall,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
