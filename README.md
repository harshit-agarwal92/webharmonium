
A professional virtual Harmonium and high-fidelity Indian music streaming platform built with Next.js 16 (App Router), TypeScript, Tone.js, Firebase Auth, and Supabase.

---

## 🚀 Getting Started

1. Clone the repository and install dependencies:
```bash
npm install
```

2. Configure environment variables in `.env.local` (see details below).

3. Run the development server:
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🔐 Environment Variables Configuration

Create a `.env.local` file in the root directory:

```env
# ==========================================
# 1. Supabase Client Configuration
# ==========================================
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key

# ==========================================
# 2. Supabase Server-Only Secret Key
# ==========================================
# Required for /api/admin to securely query users, stats, analytics & bypass RLS on server.
# NEVER prefix with NEXT_PUBLIC_! Keep this key secret on the server.
# Find it in: Supabase Dashboard > Project Settings > API > Project API Keys > "service_role" secret
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-secret-key

# ==========================================
# 3. Firebase Client Configuration
# ==========================================
# Find these in: Firebase Console > Project Settings > General > Your apps (Web app)
NEXT_PUBLIC_FIREBASE_API_KEY=your-firebase-api-key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your-messaging-sender-id
NEXT_PUBLIC_FIREBASE_APP_ID=your-app-id
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=your-measurement-id
```

---

## 🗄️ Supabase Database & Schema Setup

1. Open your project on [Supabase Dashboard](https://supabase.com/dashboard).
2. Go to the **SQL Editor** in the left sidebar.
3. Open `public/supabase_schema.sql` from this repository, copy all contents, paste into the SQL editor, and click **Run**.
4. This creates the following tables with Row Level Security (RLS) and performance indexes:
   - `public.users` (user accounts and admin roles)
   - `public.favorites` (saved tracks per user)
   - `public.playlists` (user custom playlists)
   - `public.playlist_songs` (tracks linked to playlists)
   - `public.recently_played` (listening history)
   - `public.featured_content` (admin homepage overrides for Trending Hits and Top Charts)
5. To promote a user to admin manually in Supabase:
   ```sql
   UPDATE public.users SET role = 'admin' WHERE email = 'user@example.com';
   ```
   Note: The super admin email `aggarwalharshit345@gmail.com` always has full clearance.

---

## 🔥 Firebase Authentication Setup

1. Go to [Firebase Console](https://console.firebase.google.com/).
2. Select your project and navigate to **Authentication** > **Sign-in method**.
3. Enable **Email/Password** provider.
4. Enable **Google** sign-in provider. Under Google configuration, ensure your authorized domains include `localhost` and your production deployment domain (e.g. `*.vercel.app`).
5. Copy your web app config from **Project Settings** into `.env.local` as documented above.
6. The app automatically persists login sessions across page refreshes using IndexedDB local persistence.

---

## 🎵 Music Player & Queue Behavior

- **Relative Queue Playback**: Playing a song from any page (Profile, Home, Search, Drawer, or Custom Playlists) sets the active queue and selects that song's exact index.
- **Next & Previous**: Next advances to `(currentIndex + 1)` and Previous navigates to `(currentIndex - 1)` relative to the current song.
- **Autoplay**: When a track ends, playback automatically transitions to the next queue item.
- **Pause & Resume**: Clicking Pause holds the playback position; pressing Play resumes playback directly from that timestamp without resetting to 0:00.
- **Persistent Recently Played**: Songs added to Recently Played are stored in local storage and synced to the database. Hindi and Unicode titles/artists are preserved during matching and deduplication.

---

## 🛡️ Admin Control Center

Accessible at `/admin` for users with administrative credentials:
- **Overview**: Real-time KPI statistics (Total Users, Featured Overrides, Favorites Saved, Plays Today, Plays This Week) and live database health status.
- **User Management**: Real-time user table with role promotion/demotion and account management.
- **Live Catalog**: Search and inspect songs across streaming providers (JioSaavn, Deezer, YouTube).
- **Playback Analytics**: Real-time leaderboard of the Top 10 Most Played Songs over the past 7 days.
- **Featured Overrides**: Pin custom songs into Trending Hits and Top Charts on the homepage.
