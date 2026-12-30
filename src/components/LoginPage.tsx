import { useState } from 'react';
import { ArrowRight, Check, LogIn, UserPlus, Wifi } from 'lucide-react';

export interface AccountRecord {
  id: string;
  fullName: string;
  username: string;
  passwordHash: string;
  createdAt: string;
}

interface LoginPageProps {
  hasExistingAccounts: boolean;
  onRegister: (fullName: string, username: string, password: string) => Promise<string | null>;
  onLogin: (username: string, password: string) => Promise<string | null>;
}

const HIGHLIGHTS = [
  'Gestion centralisée de vos zones Wi-Fi et routeurs MikroTik',
  'Forfaits sur mesure en Ariary, débits contrôlés et coupure automatique',
  'Génération rapide et impression thermique 58 mm, 80 mm ou A4',
];

export function LoginPage({
  hasExistingAccounts,
  onRegister,
  onLogin,
}: LoginPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>(
    hasExistingAccounts ? 'login' : 'register'
  );
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser) {
      setError('Veuillez saisir un nom d’utilisateur ou un e-mail.');
      return;
    }

    if (password.length < 4) {
      setError('Le mot de passe doit contenir au moins 4 caractères.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        if (!fullName.trim()) {
          setError('Veuillez saisir votre nom complet.');
          setSubmitting(false);
          return;
        }
        if (password !== confirmPassword) {
          setError('Les mots de passe ne correspondent pas.');
          setSubmitting(false);
          return;
        }
        const err = await onRegister(fullName.trim(), cleanUser, password);
        if (err) setError(err);
      } else {
        const err = await onLogin(cleanUser, password);
        if (err) setError(err);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-[#0F172A] lg:grid lg:grid-cols-12">
      {/* Editorial Architectural Visual Panel */}
      <div className="relative hidden overflow-hidden bg-[#0E141B] lg:col-span-6 lg:flex lg:flex-col lg:justify-between xl:col-span-7">
        <img
          src="/src/assets/images/auth_wifizone_panel_1798657635145.jpg"
          alt="Espace coworking moderne équipé d’une zone Wi-Fi haut débit"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0B0F14]/95 via-[#0B0F14]/60 to-[#0B0F14]/20"
        />

        <div className="relative z-10 flex items-center gap-3 p-10 xl:p-12">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white backdrop-blur-md">
            <Wifi className="h-5 w-5" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-white">
            MikroCloud
          </span>
        </div>

        <div className="relative z-10 max-w-xl p-10 xl:p-12">
          <p className="text-xs font-semibold tracking-wide text-teal-300">
            Plateforme de gestion Wi-Fi Zone
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold leading-tight text-white xl:text-4xl">
            Pilotez vos hotspots et vos tickets avec élégance.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-200/90">
            Une console claire et moderne pensée pour les gérants de zones Wi-Fi,
            espaces coworking, cafés et hôtels équipés de routeurs MikroTik.
          </p>

          <ul className="mt-7 space-y-3 border-t border-white/15 pt-6 text-sm text-slate-100">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Clean Luminous Auth Form Panel */}
      <div className="flex min-h-screen items-center justify-center px-6 py-12 lg:col-span-6 lg:bg-white xl:col-span-5">
        <div className="w-full max-w-[400px]">
          {/* Mobile Brand Lockup */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E] text-white">
              <Wifi className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-lg font-bold tracking-tight text-slate-900">
                MikroCloud
              </p>
              <p className="text-xs text-slate-500">Gestion Wi-Fi Zone</p>
            </div>
          </div>

          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              {mode === 'register' ? 'Créer votre espace' : 'Bon retour'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              {mode === 'register'
                ? 'Configurez votre compte pour gérer votre première zone Wi-Fi.'
                : 'Connectez-vous pour accéder à vos zones, forfaits et tickets.'}
            </p>
          </div>

          {/* Segmented Mode Switcher */}
          <div className="mt-7 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Se connecter
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Créer un compte
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="reg-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Nom complet
                </label>
                <input
                  id="reg-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ex : Rabe Andriana"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-[#0F766E] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="login-user"
                className="block text-xs font-semibold text-slate-700"
              >
                Nom d’utilisateur ou e-mail
              </label>
              <input
                id="login-user"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ex : admin@monsite.mg"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="login-pass"
                className="block text-xs font-semibold text-slate-700"
              >
                Mot de passe
              </label>
              <input
                id="login-pass"
                type="password"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Au moins 4 caractères"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label
                  htmlFor="reg-confirm"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Confirmer le mot de passe
                </label>
                <input
                  id="reg-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Répétez le mot de passe"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-[#0F766E] focus:outline-none"
                />
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0D625C] disabled:opacity-60"
            >
              {mode === 'register' ? (
                <>
                  <UserPlus className="h-4 w-4" />
                  Créer mon compte et démarrer
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" />
                  Se connecter
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs leading-relaxed text-slate-500">
            {hasExistingAccounts
              ? 'Chaque espace conserve ses propres zones Wi-Fi, forfaits, tickets et modèles.'
              : 'Aucun compte enregistré pour le moment. Créez le vôtre pour démarrer immédiatement.'}
          </p>
        </div>
      </div>
    </div>
  );
}
