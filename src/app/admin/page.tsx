'use client';

import { useAuth } from '@/context/AuthContext';
import AdminDashboard from '@/components/AdminDashboard';
import Link from 'next/link';
import { ArrowLeft, Loader2, Lock, ShieldAlert } from 'lucide-react';

export default function AdminPage() {
  const { user, isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-black text-white p-6 md:p-10 flex flex-col items-center justify-center space-y-4">
        <Loader2 className="w-8 h-8 text-pink-500 animate-spin" />
        <p className="text-xs font-bold uppercase tracking-widest text-white/50">Verifying Admin Credentials...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-black text-white p-6 md:p-10 flex flex-col items-center justify-center space-y-4 text-center">
        <div className="p-8 bg-white/5 rounded-3xl border border-white/10 max-w-md w-full">
          <div className="w-14 h-14 bg-pink-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-pink-500/20">
            <Lock className="w-7 h-7 text-pink-500" />
          </div>
          <h2 className="text-xl font-black uppercase tracking-wider text-white">Authentication Required</h2>
          <p className="text-xs text-white/50 mt-2 leading-relaxed">
            Please log in with an administrator account to access the Control Center.
          </p>
          <div className="mt-6 flex items-center justify-center gap-4">
            <Link 
              href="/music" 
              className="px-6 py-3 bg-gradient-to-r from-pink-500 to-purple-600 rounded-2xl text-xs font-black uppercase tracking-wider text-white hover:opacity-90 transition-all shadow-[0_0_20px_rgba(236,72,153,0.3)]"
            >
              Go to Music & Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!isAdmin && user.email !== 'aggarwalharshit345@gmail.com') {
    return (
      <div className="min-h-screen bg-black text-white p-6 md:p-10 flex flex-col items-center justify-center space-y-4 text-center">
        <div className="p-8 bg-white/5 rounded-3xl border border-white/10 max-w-md w-full">
          <div className="w-14 h-14 bg-red-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-red-500/20">
            <ShieldAlert className="w-7 h-7 text-red-500 animate-pulse" />
          </div>
          <h2 className="text-xl font-black uppercase tracking-wider text-white">Access Denied</h2>
          <p className="text-xs text-white/50 mt-2 leading-relaxed">
            Your account ({user.email}) does not possess administrative clearance.
          </p>
          <div className="mt-6 flex items-center justify-center gap-4">
            <Link 
              href="/music" 
              className="px-6 py-3 bg-white/10 hover:bg-white/20 rounded-2xl text-xs font-black uppercase tracking-wider text-white transition-all border border-white/10"
            >
              Return to Music
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white p-6 md:p-10 selection:bg-pink-500/30">
      <div className="max-w-7xl mx-auto mb-6">
        <Link href="/music" className="inline-flex items-center gap-2 text-white/40 hover:text-white transition-colors group">
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          <span className="font-bold uppercase tracking-widest text-[10px]">Back to Sargam</span>
        </Link>
      </div>
      <AdminDashboard currentUserEmail={user.email || ''} />
    </div>
  );
}
