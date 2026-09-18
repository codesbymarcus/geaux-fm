import type { Metadata } from "next";
import { Space_Grotesk } from "next/font/google";
import "./globals.css";
import PlayingToastProvider from "./components/PlayingToastProvider";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Geaux — Request Songs & Tip Your DJ Live",
  description: "Request songs and tip your DJ in real time. Find live DJs near you, send requests, and keep the party going all night.",
  keywords: ["DJ", "song request", "tip your DJ", "live DJ", "nightlife", "music request app"],
  authors: [{ name: "Geaux" }],
  creator: "Geaux",
  metadataBase: new URL("https://geaux.fm"),
  openGraph: {
    title: "Geaux — Request Songs & Tip Your DJ Live",
    description: "Request songs and tip your DJ in real time. Find live DJs near you, send requests, and keep the party going all night.",
    url: "https://geaux.fm",
    siteName: "Geaux",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Geaux — Request Songs & Tip Your DJ Live",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Geaux — Request Songs & Tip Your DJ Live",
    description: "Request songs and tip your DJ in real time. Find live DJs near you, send requests, and keep the party going all night.",
    images: ["/og-image.png"],
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "GEAUX",
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/icon-192.png",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover" as const,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} h-full antialiased`} style={{ fontFamily: "var(--font-space-grotesk), sans-serif" }}
    >
      <body className="min-h-full flex flex-col"><PlayingToastProvider />{children}<script dangerouslySetInnerHTML={{ __html: `
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', function() {
          navigator.serviceWorker.register('/sw.js');
        });
      }
    ` }} />
    </body>
    </html>
  );
}
