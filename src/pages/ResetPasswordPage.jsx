// ResetPasswordPage.jsx
// Shown when a user arrives via a password-reset email link. The Supabase
// client has already established a temporary recovery session, so we just
// collect a new password and save it.

import { useState } from 'react';
import { updatePassword } from '../helpers/authStore';

function ResetPasswordPage({ onDone }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await updatePassword(password);
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="screen account-screen">
      <header className="screen-header">
        <h1>{done ? 'Password updated' : 'Set a new password'}</h1>
        <p>
          {done
            ? "You're all set. Your new password is saved and you're signed in."
            : 'Choose a new password for your account.'}
        </p>
      </header>

      <section className="account-card">
        {done ? (
          <button className="btn btn-primary btn-wide" type="button" onClick={onDone}>
            Continue to Nexus
          </button>
        ) : (
          <form className="auth-form" onSubmit={handleSubmit}>
            <input
              type="password"
              placeholder="New password (min 6 characters)"
              value={password}
              onChange={event => setPassword(event.target.value)}
              autoComplete="new-password"
              minLength={6}
              required
            />
            {error && <p className="auth-error">{error}</p>}
            <button className="btn btn-primary btn-wide" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save new password'}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}

export default ResetPasswordPage;
