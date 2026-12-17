import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'UNION DES JEUNES SARBA',
    short_name: 'JEUNES SARBA',
    description: 'Recensement et gestion des membres — fonctionne hors-ligne sur le terrain.',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#F4F7F4',
    theme_color: '#165B29',
    lang: 'fr-CI',
    categories: ['productivity', 'social'],
    icons: [
      { src: '/logo.jpg', sizes: '1024x1024', type: 'image/jpeg', purpose: 'any' },
      { src: '/logo.jpg', sizes: '1024x1024', type: 'image/jpeg', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Nouvelle inscription', url: '/inscription?tab=form' },
      { name: 'Liste des membres', url: '/annuaire' },
    ],
  };
}
