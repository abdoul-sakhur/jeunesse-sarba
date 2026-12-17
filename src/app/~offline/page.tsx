import Link from 'next/link';

export const metadata = { title: 'Hors-ligne' };

/** Page de repli du Service Worker pour les pages jamais visitées hors-ligne. */
export default function OfflinePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-cream p-6">
      <div className="max-w-md rounded-frame border border-cream-border bg-white p-8 text-center shadow-frame">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-warn-50 font-display text-2xl text-warn">⚡</div>
        <h1 className="mt-4 font-display text-xl font-extrabold text-ink">Vous êtes hors-ligne</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Cette page n’a pas encore été ouverte sur cet appareil. Les pages déjà visitées et le formulaire d’inscription restent disponibles :
          vos saisies seront synchronisées au retour du réseau.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Link href="/inscrire" className="btn-primary">Ouvrir le formulaire d’inscription</Link>
          <Link href="/connexion" className="btn-secondary">Connexion à la plateforme</Link>
        </div>
      </div>
    </div>
  );
}
