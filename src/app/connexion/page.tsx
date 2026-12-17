'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Lock, LogIn, Mail, ShieldCheck, Sparkles, UserPlus } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { BrandLogo } from '@/components/ui';

export default function ConnexionPage() {
  const { mode, signIn, signInDemo, session, ready } = useApp();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (ready && session.isBureau) router.replace('/dashboard');
  }, [ready, session.isBureau, router]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const err = await signIn(email.trim(), password);
    setLoading(false);
    if (err) setError(err);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="overflow-hidden rounded-frame border border-cream-border bg-white shadow-frame">
          <div className="bg-brand px-6 py-7 text-white">
            <BrandLogo size={60} className="ring-0" />
            <h1 className="mt-4 font-display text-2xl font-extrabold">Connexion à la plateforme</h1>
            <p className="mt-1 text-sm text-white/85">Connectez-vous pour accéder à la gestion de l’UNION DES JEUNES SARBA.</p>
          </div>

          <div className="space-y-5 p-6">
            {mode === 'demo' ? (
              <>
                <div className="flex items-start gap-3 rounded-xl bg-cream-light p-4 text-sm">
                  <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
                  <p className="text-ink-muted">
                    <strong className="text-ink">Mode démonstration.</strong> Aucune base Supabase n’est configurée : les données sont stockées localement
                    (IndexedDB).
                  </p>
                </div>
                <button
                  className="btn-primary w-full"
                  onClick={() => {
                    signInDemo();
                    router.replace('/dashboard');
                  }}
                >
                  <ShieldCheck className="h-5 w-5" /> Ouvrir une session bureau (démo)
                </button>
              </>
            ) : (
              <form onSubmit={onSubmit} className="space-y-4">
                <div>
                  <label className="label flex items-center gap-1.5"><Mail className="h-4 w-4 text-brand" /> Adresse email</label>
                  <input
                    className="input"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@gmail.com"
                  />
                </div>
                <div>
                  <label className="label flex items-center gap-1.5"><Lock className="h-4 w-4 text-brand" /> Mot de passe</label>
                  <input
                    className="input"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>
                {error && <p className="rounded-xl bg-danger-50 px-4 py-3 text-sm font-semibold text-danger-700">{error}</p>}
                <button className="btn-primary w-full" disabled={loading}>
                  {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <LogIn className="h-5 w-5" />} Se connecter
                </button>
                <p className="text-center text-xs text-ink-muted">
                  Votre session reste active sur cet appareil jusqu’à votre déconnexion.
                </p>
              </form>
            )}
          </div>
        </div>

        {/* Lien vers la seule page publique autorisée */}
        <div className="rounded-2xl border border-cream-border bg-white/80 p-4 text-center">
          <p className="text-sm text-ink-muted">Vous souhaitez vous inscrire comme membre ?</p>
          <Link href="/inscrire" className="btn-secondary mt-2.5 w-full">
            <UserPlus className="h-4 w-4 text-brand" /> Accéder au formulaire d’inscription
          </Link>
        </div>
      </div>
    </div>
  );
}
