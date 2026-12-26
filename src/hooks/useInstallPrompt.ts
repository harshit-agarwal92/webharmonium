'use client';

import { useState, useEffect, useSyncExternalStore } from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: Array<string>;
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

/**
 * Returns true when Sargam is running inside an installed PWA, standalone
 * web app, Android TWA/APK, or launched with `?from_app=1`.
 */
export function isRunningInApp(): boolean {
  if (typeof window === 'undefined') return false;

  const isDisplayStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches;

  const isIosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );

  const isAndroidAppReferrer =
    typeof document !== 'undefined' &&
    document.referrer.startsWith('android-app://');

  const isFromAppParam =
    new URLSearchParams(window.location.search).get('from_app') === '1';

  return (
    isDisplayStandalone ||
    isIosStandalone ||
    isAndroidAppReferrer ||
    isFromAppParam
  );
}

const emptySubscribe = () => () => {};
const getServerSnapshot = () => false;

function subscribeDisplayMode(callback: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) return emptySubscribe();
  const mqStandalone = window.matchMedia('(display-mode: standalone)');
  const mqFullscreen = window.matchMedia('(display-mode: fullscreen)');
  const mqMinimal = window.matchMedia('(display-mode: minimal-ui)');
  mqStandalone.addEventListener('change', callback);
  mqFullscreen.addEventListener('change', callback);
  mqMinimal.addEventListener('change', callback);
  window.addEventListener('appinstalled', callback);
  return () => {
    mqStandalone.removeEventListener('change', callback);
    mqFullscreen.removeEventListener('change', callback);
    mqMinimal.removeEventListener('change', callback);
    window.removeEventListener('appinstalled', callback);
  };
}

export function useInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installedViaPrompt, setInstalledViaPrompt] = useState(false);

  const detectedInApp = useSyncExternalStore(
    subscribeDisplayMode,
    isRunningInApp,
    getServerSnapshot
  );

  const isAppInstalled = detectedInApp || installedViaPrompt;

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setInstalledViaPrompt(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const triggerInstall = async () => {
    if (!deferredPrompt) return false;

    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      setInstalledViaPrompt(true);
      return true;
    }
    return false;
  };

  return { deferredPrompt, isAppInstalled, triggerInstall };
}
