import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppProvider } from '@/components/providers/AppProvider';
import SiteShell from '@/components/layout/SiteShell';

export const metadata: Metadata = {
  title: 'CS Controls Browser — Minecraft Controls Marketplace & Studio',
  description:
    'CS Controls Browser: discover, download, rate, and publish pro Minecraft control configurations built for CS Launcher. Community marketplace + full Developer Studio.',
  applicationName: 'CS Controls Browser',
  icons: {
    icon: '/icon.svg',
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: 'CS Controls Browser — Minecraft Controls Marketplace & Studio',
    description:
      'Discover, download, rate, and publish pro Minecraft control packs for CS Launcher.',
    images: ['/images/banner-cs-control-browser.jpg'],
    type: 'website',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#131417',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        {/* Self-hosted variable fonts, preloaded for fast first paint */}
        <link
          rel="preload"
          href="/fonts/silkscreen-700.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/inter-variable.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        {/* Brand banner — preloaded; it is the hero LCP element */}
        <link
          rel="preload"
          href="/images/banner-cs-control-browser.jpg"
          as="image"
          type="image/jpeg"
          fetchPriority="high"
        />
      </head>
      <body className="antialiased selection:bg-[#3c8527] selection:text-white">
        <AppProvider>
          <SiteShell>{children}</SiteShell>
        </AppProvider>
      </body>
    </html>
  );
}
