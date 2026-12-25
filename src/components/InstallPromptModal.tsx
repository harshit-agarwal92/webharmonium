'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import { DownloadCloud, X, Smartphone, Share, MoreVertical } from 'lucide-react';

const APK_DOWNLOAD_URL =
  'https://github.com/harshit-agarwal92/webharmonium/releases/download/v1.0.0/Sargam.apk';

export const OPEN_INSTALL_MODAL_EVENT = 'sargam:open-install';

export function triggerInstallModal() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_INSTALL_MODAL_EVENT));
  }
}

export function InstallPromptModal() {
  const { deferredPrompt, isAppInstalled, triggerInstall } = useInstallPrompt();
  const [showPrompt, setShowPrompt] = useState(false);
  const [showFallbackGuide, setShowFallbackGuide] = useState(false);

  const isIOS = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isAndroid = typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);

  // Listen for manual "Install App" button clicks from Sidebar / anywhere
  useEffect(() => {
    const handleManualOpen = async () => {
      if (isAppInstalled) return;
      if (isAndroid) {
        setShowFallbackGuide(false);
        setShowPrompt(true);
        return;
      }
      if (deferredPrompt) {
        const installed = await triggerInstall();
        if (!installed) {
          setShowPrompt(true);
        }
        return;
      }
      setShowFallbackGuide(true);
      setShowPrompt(true);
    };

    window.addEventListener(OPEN_INSTALL_MODAL_EVENT, handleManualOpen);
    return () => window.removeEventListener(OPEN_INSTALL_MODAL_EVENT, handleManualOpen);
  }, [deferredPrompt, isAppInstalled, isAndroid, triggerInstall]);

  // Subtle auto-prompt once per hour on desktop/iOS (hide default beforeinstallprompt on Android/mobile)
  useEffect(() => {
    if (isAppInstalled || isAndroid) return;
    const lastDismissed = localStorage.getItem('sargam_install_dismissed');
    if (lastDismissed && Date.now() - parseInt(lastDismissed, 10) < 60 * 60 * 1000) {
      return;
    }

    const timer = window.setTimeout(() => {
      if (deferredPrompt || isIOS) {
        setShowFallbackGuide(!deferredPrompt);
        setShowPrompt(true);
      }
    }, 4500);

    return () => window.clearTimeout(timer);
  }, [deferredPrompt, isAppInstalled, isAndroid, isIOS]);

  const handleDismiss = useCallback(() => {
    setShowPrompt(false);
    localStorage.setItem('sargam_install_dismissed', Date.now().toString());
  }, []);

  const handleInstallClick = useCallback(async () => {
    if (deferredPrompt) {
      const success = await triggerInstall();
      if (success) setShowPrompt(false);
    } else {
      setShowFallbackGuide(true);
    }
  }, [deferredPrompt, triggerInstall]);

  return (
    <AnimatePresence>
      {showPrompt && !isAppInstalled && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={handleDismiss}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#14101d] rounded-[28px] p-6 relative overflow-hidden border border-white/15 shadow-2xl"
          >
            <button
              onClick={handleDismiss}
              aria-label="Close install modal"
              className="absolute top-4 right-4 p-2 rounded-full bg-white/5 text-white/55 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-col items-center text-center space-y-4 pt-2">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#EC4899] to-[#8B5CF6] flex items-center justify-center shadow-lg">
                <Smartphone className="w-8 h-8 text-white" />
              </div>

              <div>
                <h3 className="text-xl font-black text-white tracking-tight">Install Sargam</h3>
                <p className="text-xs sm:text-sm text-white/60 mt-1.5 leading-relaxed">
                  Launch Sargam as a standalone app with full-screen playback and one-tap home screen access.
                </p>
              </div>

              {showFallbackGuide && !deferredPrompt ? (
                <div className="w-full text-left p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2.5 text-xs text-white/80">
                  {isIOS ? (
                    <>
                      <p className="font-bold text-white flex items-center gap-2">
                        <Share className="w-4 h-4 text-[#EC4899]" /> Install on iPhone / iPad
                      </p>
                      <p>1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</p>
                      <p>2. Select <strong>&ldquo;Add to Home Screen&rdquo;</strong>.</p>
                      <p>3. Tap <strong>Add</strong> to launch Sargam standalone.</p>
                    </>
                  ) : (
                    <>
                      <p className="font-bold text-white flex items-center gap-2">
                        <MoreVertical className="w-4 h-4 text-[#EC4899]" /> Install on Android / Desktop
                      </p>
                      <p>1. Open your browser menu (<strong>⋮</strong> in Chrome).</p>
                      <p>2. Tap <strong>&ldquo;Install app&rdquo;</strong> or <strong>&ldquo;Add to Home screen&rdquo;</strong>.</p>
                    </>
                  )}
                </div>
              ) : null}

              <div className="w-full pt-2 flex flex-col gap-2.5">
                {isAndroid && (
                  <a
                    href={APK_DOWNLOAD_URL}
                    download="Sargam.apk"
                    rel="noopener noreferrer"
                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] text-white font-black uppercase tracking-widest text-xs active:scale-95 transition-transform flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <DownloadCloud className="w-4 h-4" /> Download APK
                  </a>
                )}
                {!isAndroid && deferredPrompt && (
                  <button
                    onClick={() => void handleInstallClick()}
                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] text-white font-black uppercase tracking-widest text-xs active:scale-95 transition-transform flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <DownloadCloud className="w-4 h-4" /> Install App Now
                  </button>
                )}
                <button
                  onClick={handleDismiss}
                  className="w-full py-3 rounded-xl border border-white/10 text-white/60 font-bold uppercase tracking-widest text-[10px] hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
                >
                  {isAndroid || deferredPrompt ? 'Maybe Later' : 'Got It'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
