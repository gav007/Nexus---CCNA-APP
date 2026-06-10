// AuthConfirmedPage.jsx
// Splash shown after a user clicks the email-confirmation link. Replaces the
// old "localhost / page not found" dead-end with a clear, branded confirmation.

function AuthConfirmedPage({ user, onContinue }) {
  return (
    <main className="screen account-screen">
      <section className="account-card auth-splash">
        <div className="auth-splash__badge" aria-hidden="true">✓</div>
        <div className="account-card__copy">
          <span className="status-chip">Verified</span>
          <h2>Email confirmed</h2>
          <p>
            {user
              ? `You're signed in as ${user.email}. Your progress will now sync across your devices.`
              : 'Your email address is verified. You can sign in now.'}
          </p>
        </div>
        <button className="btn btn-primary btn-wide" type="button" onClick={onContinue}>
          Continue to Nexus
        </button>
      </section>
    </main>
  );
}

export default AuthConfirmedPage;
