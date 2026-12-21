import type { Metadata, Viewport } from 'next';
import { AppShell } from '@/components/AppShell';
import { AppProvider } from '@/context/AppContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'KalaSetu — Know the hands behind it.',
  description: 'Marketplace for Odisha handloom and handicrafts with checked Making Stories.',
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: '#A33B20',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased pb-20 md:pb-0">
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}
