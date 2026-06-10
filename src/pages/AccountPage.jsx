// AccountPage.jsx
// Dedicated account screen. Reached from the small auth button in the home
// header. Wraps the existing AuthPanel so sign-in/up/out lives in one place
// instead of cluttering the Tools screen.

import AuthPanel from '../components/AuthPanel';
import { getProgressSummary } from '../helpers/progressStore';

function AccountPage({ user, progress, onImport, onBack }) {
  const summary = getProgressSummary(progress);

  return (
    <main className="screen account-screen">
      <button className="back-link" type="button" onClick={onBack}>
        <span className="back-chevron">&lt;</span>
        <span>Back</span>
      </button>

      <header className="screen-header">
        <h1>Your account</h1>
        <p>Sign in to save your progress and sync it across devices.</p>
      </header>

      <AuthPanel user={user} localSessionCount={summary.sessionsCompleted} onImport={onImport} />
    </main>
  );
}

export default AccountPage;
