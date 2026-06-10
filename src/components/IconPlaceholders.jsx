// IconPlaceholders.jsx
// Temporary line-icon system for CCNA Mastery.
//
// These simple SVG components keep one visual style until a custom icon pack
// is designed. They use currentColor so CSS controls teal/orange/grey states.

function SvgIcon({ className, children }) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function IconStroke({ d }) {
  return <path d={d} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />;
}

function IconCircle({ cx, cy, r }) {
  return <circle cx={cx} cy={cy} r={r} stroke="currentColor" strokeWidth="2.4" />;
}

export function AppLogoMark() {
  return (
    <SvgIcon className="AppLogoMark icon-line icon-accent">
      <IconStroke d="M12 32 L22 22 L34 28" />
      <IconStroke d="M22 22 V12 H34 L30 16 L34 20 H22" />
      <IconCircle cx="12" cy="32" r="4" />
      <IconCircle cx="22" cy="22" r="4" />
      <IconCircle cx="34" cy="28" r="4" />
    </SvgIcon>
  );
}

export function CourseIcon({ courseName }) {
  if (courseName === 'CCNA1') {
    return (
      <SvgIcon className="CourseIcon icon-line icon-accent">
        <IconStroke d="M24 12 V24" />
        <IconStroke d="M12 34 V28 C12 25.8 13.8 24 16 24 H32 C34.2 24 36 25.8 36 28 V34" />
        <IconCircle cx="24" cy="12" r="4" />
        <IconCircle cx="12" cy="36" r="4" />
        <IconCircle cx="24" cy="36" r="4" />
        <IconCircle cx="36" cy="36" r="4" />
      </SvgIcon>
    );
  }

  if (courseName === 'CCNA2') {
    return (
      <SvgIcon className="CourseIcon icon-line icon-accent">
        <rect x="10" y="13" width="28" height="22" rx="4" stroke="currentColor" strokeWidth="2.4" />
        <IconStroke d="M17 20 H19" />
        <IconStroke d="M17 28 H19" />
        <IconStroke d="M25 20 H32" />
        <IconStroke d="M25 28 H32" />
      </SvgIcon>
    );
  }

  return (
    <SvgIcon className="CourseIcon icon-line icon-accent">
      <IconStroke d="M12 32 C18 20 26 36 36 18" />
      <IconStroke d="M36 18 L39 24" />
      <IconCircle cx="12" cy="32" r="4" />
      <IconCircle cx="24" cy="28" r="4" />
      <IconCircle cx="36" cy="18" r="4" />
    </SvgIcon>
  );
}

export function ToolIcon({ type }) {
  if (type === 'flashcards') {
    return (
      <SvgIcon className="ToolIcon icon-line icon-accent">
        <rect x="12" y="16" width="22" height="18" rx="3" stroke="currentColor" strokeWidth="2.4" />
        <IconStroke d="M16 12 L36 16" />
        <IconStroke d="M17 24 H28" />
        <IconStroke d="M17 29 H24" />
      </SvgIcon>
    );
  }

  if (type === 'exam') {
    return (
      <SvgIcon className="ToolIcon icon-line icon-accent">
        <IconStroke d="M16 13 H32 V19 C32 25 28.5 29 24 30 C19.5 29 16 25 16 19 V13 Z" />
        <IconStroke d="M18 17 H12 C12 24 15 27 19 27" />
        <IconStroke d="M30 17 H36 C36 24 33 27 29 27" />
        <IconStroke d="M24 30 V36" />
        <IconStroke d="M19 38 H29" />
        <IconStroke d="M24 18 L25.8 21.5 L29.5 22 L26.8 24.5 L27.5 28 L24 26 L20.5 28 L21.2 24.5 L18.5 22 L22.2 21.5 Z" />
      </SvgIcon>
    );
  }

  if (type === 'binary') {
    return (
      <SvgIcon className="ToolIcon icon-line icon-accent">
        <rect x="10" y="12" width="28" height="24" rx="4" stroke="currentColor" strokeWidth="2.4" />
        <IconStroke d="M15 20 H19" />
        <IconStroke d="M15 28 H19" />
        <IconStroke d="M23 18 H31" />
        <IconStroke d="M23 24 H31" />
        <IconStroke d="M23 30 H27" />
        <IconCircle cx="34" cy="18" r="2.5" />
        <IconCircle cx="34" cy="24" r="2.5" />
        <IconCircle cx="34" cy="30" r="2.5" />
      </SvgIcon>
    );
  }

  return (
    <SvgIcon className="ToolIcon icon-line icon-accent">
      <IconStroke d="M14 14 H34" />
      <IconStroke d="M14 24 H34" />
      <IconStroke d="M14 34 H34" />
      <IconCircle cx="16" cy="14" r="3" />
      <IconCircle cx="24" cy="24" r="3" />
      <IconCircle cx="32" cy="34" r="3" />
    </SvgIcon>
  );
}

export function QuestionTypeIcon() {
  return (
    <SvgIcon className="QuestionTypeIcon icon-line">
      <IconCircle cx="24" cy="24" r="12" />
      <IconCircle cx="24" cy="24" r="3" />
    </SvgIcon>
  );
}

export function QuizSecurityIcon() {
  return (
    <SvgIcon className="QuizSecurityIcon icon-line icon-accent">
      <IconCircle cx="21" cy="22" r="12" />
      <IconStroke d="M9 22 H33" />
      <IconStroke d="M21 10 C17 14 15 18 15 22 C15 26 17 30 21 34" />
      <IconStroke d="M21 10 C25 14 27 18 27 22" />
      <rect x="29" y="25" width="10" height="9" rx="2" stroke="currentColor" strokeWidth="2.4" />
      <IconStroke d="M32 25 V22 C32 20 33.2 18.8 34.8 18.8 C36.5 18.8 38 20 38 22 V25" />
    </SvgIcon>
  );
}

export function EmptyStateIcon() {
  return (
    <SvgIcon className="EmptyStateIcon icon-line icon-accent">
      <IconCircle cx="24" cy="24" r="13" />
      <IconCircle cx="24" cy="24" r="5" />
      <IconStroke d="M24 6 V14" />
      <IconStroke d="M24 34 V42" />
      <IconStroke d="M6 24 H14" />
      <IconStroke d="M34 24 H42" />
    </SvgIcon>
  );
}

export function NavIcon({ name }) {
  if (name === 'home') {
    return (
      <SvgIcon className="NavIcon icon-line">
        <IconStroke d="M10 23 L24 11 L38 23" />
        <IconStroke d="M15 21 V38 H33 V21" />
        <IconStroke d="M21 38 V28 H27 V38" />
      </SvgIcon>
    );
  }

  if (name === 'quiz') {
    return (
      <SvgIcon className="NavIcon icon-line">
        <rect x="12" y="10" width="24" height="28" rx="4" stroke="currentColor" strokeWidth="2.4" />
        <IconStroke d="M18 18 H29" />
        <IconStroke d="M18 26 H30" />
        <IconStroke d="M18 34 L22 30 L18 26" />
      </SvgIcon>
    );
  }

  if (name === 'review') {
    return (
      <SvgIcon className="NavIcon icon-line">
        <IconStroke d="M16 10 H32 V39 L24 34 L16 39 V10 Z" />
      </SvgIcon>
    );
  }

  return (
    <SvgIcon className="NavIcon icon-line">
      <rect x="10" y="10" width="10" height="10" rx="2" stroke="currentColor" strokeWidth="2.4" />
      <rect x="28" y="10" width="10" height="10" rx="2" stroke="currentColor" strokeWidth="2.4" />
      <rect x="10" y="28" width="10" height="10" rx="2" stroke="currentColor" strokeWidth="2.4" />
      <rect x="28" y="28" width="10" height="10" rx="2" stroke="currentColor" strokeWidth="2.4" />
    </SvgIcon>
  );
}
