import withPWAInit from '@ducanh2912/next-pwa';

/**
 * PWA offline-first :
 *  - précache des assets de build (Workbox)
 *  - mise en cache des navigations front (pages déjà visitées disponibles hors-ligne)
 *  - page de repli /~offline pour les pages jamais visitées
 *  - reloadOnOnline désactivé : c'est le hook useOfflineSync qui gère le retour réseau
 */
const withPWA = withPWAInit({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development',
  register: true,
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  reloadOnOnline: false,
  cacheStartUrl: true,
  fallbacks: { document: '/~offline' },
  workboxOptions: { disableDevLogs: true },
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
};

export default withPWA(nextConfig);
