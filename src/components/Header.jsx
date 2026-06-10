// Header.jsx
// Top bar shown on every page.
// Renders a back button when the user is inside a quiz or results screen.

function Header({ view, onBackToHome, activeGroup }) {
  const showBack = view === 'quiz' || view === 'results';

  return (
    <header className="header">
      {showBack && (
        <button className="btn btn-ghost" onClick={onBackToHome}>
          ← Back
        </button>
      )}

      <div>
        <div className="header-title">CCNA Quiz</div>
        {activeGroup && view !== 'home' && (
          <div className="header-subtitle">
            {activeGroup.course} · {activeGroup.module_title}
          </div>
        )}
      </div>
    </header>
  );
}

export default Header;
