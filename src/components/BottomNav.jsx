// BottomNav.jsx
// Mobile app navigation. Hidden during active quiz mode by App.jsx.

import { NavIcon } from './IconPlaceholders';

const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'review', label: 'Review' },
  { id: 'tools', label: 'Tools' },
];

function BottomNav({ activeTab, onNavigate }) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {NAV_ITEMS.map(item => {
        const isActive = activeTab === item.id;

        return (
          <button
            key={item.id}
            className={`bottom-nav-item ${isActive ? 'active' : ''}`}
            type="button"
            onClick={() => onNavigate(item.id)}
            aria-current={isActive ? 'page' : undefined}
          >
            <span className="bottom-nav-indicator" />
            <NavIcon name={item.id} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export default BottomNav;
