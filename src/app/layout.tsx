import type { Metadata, Viewport } from "next";
import { Inter, Poppins } from "next/font/google";
import "./globals.css";
import { AudioProvider } from "@/context/AudioContext";
import { MainLayout } from "@/components/MainLayout";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: 'swap',
});

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  display: 'swap',
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#EC4899",
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://sargam.app"),
  title: "Sargam | Stream Music & Play Harmonium",
  description: "A sleek, database-driven music streaming platform and virtual harmonium.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Sargam | Stream Music & Play Harmonium",
    description: "A sleek, database-driven music streaming platform and virtual harmonium.",
    url: "https://sargam.app",
    siteName: "Sargam",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Sargam Music App",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Sargam | Stream Music & Play Harmonium",
    description: "A sleek, database-driven music streaming platform and virtual harmonium.",
    creator: "@sargammusic",
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Sargam",
    statusBarStyle: "black-translucent",
  },
};

import { AuthProvider } from "@/context/AuthContext";
import { PlaylistPickerProvider } from "@/context/PlaylistPickerContext";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${poppins.variable} h-full antialiased dark`}
    >
      <body className="min-h-[100dvh] font-sans bg-black text-white selection:bg-masti-pink/20 overflow-x-hidden">
        <AuthProvider>
          <AudioProvider>
            <PlaylistPickerProvider>
              <MainLayout>
                {children}
              </MainLayout>
            </PlaylistPickerProvider>
          </AudioProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
