import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppProvider } from '@/components/providers/AppProvider';
import SiteShell from '@/components/layout/SiteShell';

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? 'https://cs-control-browser.vercel.app';
const socialImage =
  'https://i.ibb.co/Jw8wBTG1/cs-control-browser-keyart-png.png';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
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
    url: siteUrl,
    siteName: 'CS Controls Browser',
    images: [
      {
        url: socialImage,
        width: 1672,
        height: 941,
        alt: 'CS Controls Browser — Browse, Explore, Control',
      },
    ],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CS Controls Browser — Minecraft Controls Marketplace & Studio',
    description:
      'Discover, download, rate, and publish pro Minecraft control packs for CS Launcher.',
    images: [socialImage],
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
