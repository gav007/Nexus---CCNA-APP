// AuthPanel.jsx
// Account sign-in / sign-up / sign-out. Renders nothing until Supabase is
// configured, so the app is unchanged for the local-only experience.

import { useState } from 'react';
import { isSupabaseConfigured, signIn, signUp, signOut, resetPassword } from '../helpers/authStore';

function AuthPanel({ user, localSessionCount = 0, onImport }) {
  if (!isSupabaseConfigured) return null;

  if (user) {
    return <SignedIn user={user} localSessionCount={localSessionCount} onImport={onImport} />;
  }

  return <SignedOut />;
}

function SignedIn({ user, localSessionCount, onImport }) {
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState(false);

  async function handleImport() {
    setImporting(true);
    try {
      await onImport();
      setImported(true);
    } finally {
      setImporting(false);
    }
  }

  return (
    <section className="account-card">
      <div className="account-card__copy">
        <span className="status-chip">Account</span>
        <h2>Signed in</h2>
        <p>{user.email}</p>
      </div>

      {localSessionCount > 0 && !imported && (
        <button className="btn btn-secondary" type="button" disabled={importing} onClick={handleImport}>
          {importing
            ? 'Importing…'
            : `Import ${localSessionCount} local ${localSessionCount === 1 ? 'quiz' : 'quizzes'}`}
        </button>
      )}

      <button className="btn btn-quiet" type="button" onClick={() => signOut()}>
        Sign out
      </button>
    </section>
  );
}

function SignedOut() {
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [resetSent, setResetSent] = useState(false);

  function switchMode(next) {
    setMode(next);
    setError(null);
    setResetSent(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'reset') {
        await resetPassword(email);
        setResetSent(true);
      } else if (mode === 'signin') {
        await signIn(email, password);
      } else {
        await signUp(email, password);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Password-reset request: email only, then a "check your inbox" confirmation.
  if (mode === 'reset') {
    return (
      <section className="account-card">
        <div className="account-card__copy">
          <span className="status-chip">Account</span>
          <h2>Reset your password</h2>
          <p>Enter the email you signed up with and we'll send you a link to set a new password.</p>
        </div>

        {resetSent ? (
          <>
            <p className="auth-success">
              Check your inbox. If an account exists for {email}, a reset link is on its way.
            </p>
            <button className="text-link" type="button" onClick={() => switchMode('signin')}>
              Back to sign in
            </button>
          </>
        ) : (
          <>
            <form className="auth-form" onSubmit={handleSubmit}>
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={event => setEmail(event.target.value)}
                autoComplete="email"
                required
              />
              {error && <p className="auth-error">{error}</p>}
              <button className="btn btn-primary btn-wide" type="submit" disabled={busy}>
                {busy ? 'Sending…' : 'Send reset link'}
              </button>
            </form>

            <button className="text-link" type="button" onClick={() => switchMode('signin')}>
              Back to sign in
            </button>
          </>
        )}
      </section>
    );
  }

  return (
    <section className="account-card">
      <div className="account-card__copy">
        <span className="status-chip">Account</span>
        <h2>{mode === 'signin' ? 'Sign in' : 'Create account'}</h2>
      </div>

      <form className="auth-form" onSubmit={handleSubmit}>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={event => setEmail(event.target.value)}
          autoComplete="email"
          required
        />
        <input
          type="password"
          placeholder="Password (min 6 characters)"
          value={password}
          onChange={event => setPassword(event.target.value)}
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          minLength={6}
          required
        />
        {error && <p className="auth-error">{error}</p>}
        <button className="btn btn-primary btn-wide" type="submit" disabled={busy}>
          {busy ? 'Working…' : mode === 'signin' ? 'Sign in' : 'Create account'}
        </button>
      </form>

      {mode === 'signin' && (
        <button className="text-link" type="button" onClick={() => switchMode('reset')}>
          Forgot your password?
        </button>
      )}

      <button
        className="text-link"
        type="button"
        onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
      >
        {mode === 'signin' ? 'No account? Create one' : 'Have an account? Sign in'}
      </button>
    </section>
  );
}

export default AuthPanel;
