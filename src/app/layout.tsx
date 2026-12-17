import type { Metadata, Viewport } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import { AppProvider } from '@/components/providers/AppProvider';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta', display: 'swap', weight: ['500', '600', '700', '800'] });

export const metadata: Metadata = {
  title: { default: 'UNION DES JEUNES SARBA', template: '%s · UNION DES JEUNES SARBA' },
  description: "Recensement, gestion des membres et administration du bureau exécutif de l'UNION DES JEUNES SARBA.",
  applicationName: 'UNION DES JEUNES SARBA',
  appleWebApp: { capable: true, title: 'UNION DES JEUNES SARBA', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  icons: { icon: '/logo.jpg', apple: '/logo.jpg' },
};

export const viewport: Viewport = {
  themeColor: '#165B29',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr-CI" className={`${inter.variable} ${jakarta.variable}`}>
      <body>
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
