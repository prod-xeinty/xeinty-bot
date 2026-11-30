import type { Metadata } from 'next';
import './globals.css';
import MarketplaceClient from '@/components/MarketplaceClient';
import { Suspense } from 'react';

export const metadata: Metadata = {
  title: 'XEINTY — Beat Marketplace',
  description:
    'XEINTY — маркетплейс авторских битов и инструменталов с интерактивной 3D-долиной звуковых волн.',
  openGraph: {
    title: 'XEINTY — Beat Marketplace',
    description:
      'XEINTY — маркетплейс авторских битов и инструменталов с интерактивной 3D-долиной звуковых волн.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'XEINTY — Beat Marketplace',
    description:
      'XEINTY — маркетплейс авторских битов и инструменталов с интерактивной 3D-долиной звуковых волн.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Manrope:wght@400;500;600;700&family=Oswald:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning><Suspense><MarketplaceClient /></Suspense>{children}</body>
    </html>
  );
}
