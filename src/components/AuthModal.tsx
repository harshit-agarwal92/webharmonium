'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (username: string) => void;
  initialMessage?: string;
}

function getFriendlyErrorMessage(err: any): string {
  const code = err?.code || '';
  const msg = err?.message || '';

  if (code === 'auth/popup-closed-by-user') {
    return 'Sign in cancelled: Google popup was closed before completing.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Popup blocked by your browser. Please allow popups for this site.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized in Firebase Console > Authentication > Settings > Authorized domains.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network connection issue. Please check your internet connection.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return 'Only one popup request allowed at a time.';
  }

  return msg.replace(/^Firebase:\s*/, '') || 'Sign in with Google failed. Please try again.';
}

export default function AuthModal({ isOpen, onClose, onSuccess, initialMessage }: AuthModalProps) {
  const { loginWithGoogle } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError(initialMessage || '');
      setSuccessMsg('');
    } else {
      setError('');
      setSuccessMsg('');
    }
  }, [isOpen, initialMessage]);

  if (!isOpen) return null;

  const handleGoogleAuth = async () => {
    setLoading(true);
    setError('');
    setSuccessMsg('');

    try {
      const user = await loginWithGoogle();
      const userName = user.displayName || user.email?.split('@')[0] || 'Music Fan';
      setSuccessMsg(`Welcome, ${userName}!`);
      setTimeout(() => {
        onSuccess?.(userName);
        onClose();
      }, 600);
    } catch (err: any) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden select-none p-4">
        {/* Backdrop */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/85 backdrop-blur-md z-0"
        />

        {/* Floating Neon Background Blobs */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none z-0 opacity-60">
          <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] rounded-full bg-gradient-to-tr from-[#9D00FF]/30 to-[#FF007F]/20 blur-[120px]" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[400px] h-[400px] rounded-full bg-gradient-to-br from-[#00F0FF]/20 to-[#9D00FF]/30 blur-[100px]" />
        </div>

        {/* Modal Card */}
        <motion.div 
          initial={{ scale: 0.95, y: 20, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.95, y: 20, opacity: 0 }}
          transition={{ type: 'spring', damping: 28, stiffness: 300 }}
          className="w-full max-w-[420px] bg-[#121212]/95 backdrop-blur-3xl rounded-[32px] p-8 md:p-10 shadow-[0_30px_100px_rgba(0,0,0,0.85)] relative z-10 border border-white/10 flex flex-col justify-center overflow-hidden"
        >
          {/* Close Button */}
          <button 
            onClick={onClose}
            className="absolute top-6 right-6 p-2 rounded-full bg-white/5 border border-white/5 text-white/60 hover:text-white transition-colors z-50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Header */}
          <div className="text-center mb-8 mt-2">
            <div className="inline-flex p-4 rounded-2xl bg-gradient-to-tr from-[#9D00FF] to-[#00F0FF] shadow-[0_0_40px_rgba(157,0,255,0.4)] mb-4">
              <Sparkles className="w-8 h-8 text-white drop-shadow-md" />
            </div>
            <h2 className="text-3xl font-black tracking-tight text-white">
              Log in to play
            </h2>
            <p className="text-sm text-white/50 font-medium mt-2">
              Join the premium cinematic audio experience with Google.
            </p>
          </div>

          {/* Dynamic Warning/Success Notifications */}
          <AnimatePresence mode="wait">
            {error && (
              <motion.div 
                key="error"
                initial={{ opacity: 0, height: 0, y: -10 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -10 }}
                className="mb-5 overflow-hidden"
              >
                <div className="p-3.5 rounded-2xl bg-[#FF007F]/10 border border-[#FF007F]/20 text-[#FF007F] text-xs font-bold flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              </motion.div>
            )}
            {successMsg && (
              <motion.div 
                key="success"
                initial={{ opacity: 0, height: 0, y: -10 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -10 }}
                className="mb-5 overflow-hidden"
              >
                <div className="p-3.5 rounded-2xl bg-[#00F0FF]/10 border border-[#00F0FF]/20 text-[#00F0FF] text-xs font-bold flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Single Google Authentication Button */}
          <div className="w-full flex justify-center pb-2">
            <button
              onClick={handleGoogleAuth}
              disabled={loading}
              className="w-full py-4 px-6 rounded-full bg-gradient-to-r from-[#9D00FF] to-[#00F0FF] text-xs font-black uppercase tracking-widest text-white flex items-center justify-center gap-3 shadow-[0_0_30px_rgba(157,0,255,0.3)] hover:shadow-[0_0_45px_rgba(0,240,255,0.5)] hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 disabled:opacity-50 disabled:grayscale cursor-pointer"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <svg className="w-5 h-5 bg-white rounded-full p-0.5" viewBox="0 0 24 24">
                    <path
                      fill="#EA4335"
                      d="M12.24 10.285V14.4h6.887c-.275 1.565-1.88 4.604-6.887 4.604-4.33 0-7.866-3.577-7.866-8s3.536-8 7.866-8c2.46 0 4.105 1.025 5.047 1.926l3.247-3.123C18.435 1.79 15.617.977 12.24.977c-6.082 0-11 4.918-11 11s4.918 11 11 11c6.348 0 10.573-4.46 10.573-10.76 0-.72-.08-1.272-.178-1.932h-10.4z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </button>
          </div>

          <p className="text-[11px] text-white/30 text-center font-medium mt-4">
            Safe & secure authentication powered by Google Firebase.
          </p>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
