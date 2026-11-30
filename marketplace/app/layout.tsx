import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'XEINTY — Beat Marketplace',
  description:
    'XEINTY — монохромный маркетплейс авторских битов и инструменталов с интерактивной 3D-долиной звуковых волн.',
  openGraph: {
    title: 'XEINTY — Beat Marketplace',
    description:
      'XEINTY — монохромный маркетплейс авторских битов и инструменталов с интерактивной 3D-долиной звуковых волн.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'XEINTY — Beat Marketplace',
    description:
      'XEINTY — монохромный маркетплейс авторских битов и инструменталов с интерактивной 3D-долиной звуковых волн.',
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
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
