import { BrandMark, NetworkArt } from '../components/layout/NetworkArt';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';

type AuthMode = 'login' | 'register';

export default function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError(null);
    setSuccessMessage(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    setError(null);
    setSuccessMessage(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Veuillez saisir une adresse e-mail valide.');
      return;
    }

    if (mode === 'register') {
      if (password.length < 8) {
        setError('Le mot de passe doit contenir au moins 8 caractères.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Les mots de passe ne correspondent pas.');
        return;
      }
    } else if (!password) {
      setError('Veuillez saisir votre mot de passe.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'register') {
        await register({ email: trimmedEmail, password });
        setMode('login');
        setPassword('');
        setConfirmPassword('');
        setSuccessMessage('Compte créé avec succès. Vous pouvez maintenant vous connecter.');
      } else {
        await login({ email: trimmedEmail, password });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Une erreur inattendue est survenue.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-layout">
      <div className="auth-visual">
        <div className="auth-brand">
          <BrandMark />
          <div>
            <div className="auth-brand-title">Plaqu’Optim</div>
            <div className="auth-brand-subtitle">Redistribution plaquettaire inter-hospitalière</div>
          </div>
        </div>

        <div className="auth-copy">
          <p>Planification hospitalière</p>
          <strong>Un réseau, une tournée.</strong>
          <span>Reliez les stocks aux besoins de chaque hôpital et comparez les itinéraires.</span>
        </div>
        <NetworkArt />
      </div>
      <div className="auth-card">
        <div className="mode-switch" role="tablist" aria-label="Authentification">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={mode === 'login' ? 'active' : ''}
            onClick={() => switchMode('login')}
          >
            Connexion
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={mode === 'register' ? 'active' : ''}
            onClick={() => switchMode('register')}
          >
            Inscription
          </button>
        </div>

        <h1 className="auth-heading">
          {mode === 'login' ? 'Se connecter à votre espace' : 'Créer un compte'}
        </h1>

        {successMessage && (
          <p className="notice notice-success" role="status">{successMessage}</p>
        )}
        {error && (
          <p className="notice notice-error" role="alert">{error}</p>
        )}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <label>
            Adresse e-mail
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nom@hopital.ma"
              disabled={isSubmitting}
              required
            />
          </label>

          <label>
            Mot de passe
            <input
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Minimum 8 caractères' : 'Votre mot de passe'}
              disabled={isSubmitting}
              required
            />
          </label>

          {mode === 'register' && (
            <label>
              Confirmer le mot de passe
              <input
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Répétez le mot de passe"
                disabled={isSubmitting}
                required
              />
            </label>
          )}

          <button type="submit" className="primary auth-submit" disabled={isSubmitting}>
            {isSubmitting
              ? mode === 'login'
                ? 'Connexion en cours…'
                : 'Création en cours…'
              : mode === 'login'
                ? 'Se connecter'
                : 'Créer le compte'}
          </button>
        </form>
      </div>
      </div>
    </div>
  );
}
