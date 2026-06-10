// stagger.js
// Shared framer-motion variants for the per-page entrance stagger: top-level
// sections rise 18px with a fade, ~0.09s apart (max ~6 staggered items per
// screen). Applied to each page's <motion.main> + direct children, so it
// composes with the App.jsx page transition and fires on view mount only —
// the view-state machine remounts pages, so tab switches replay naturally
// but in-page state changes never do.
//
// Reduced motion: pages pass `initial={reduceMotion ? false : 'hidden'}`,
// which renders the subtree directly in its final state.

export const STAGGER_PAGE = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09 } },
};

export const STAGGER_ITEM = {
  hidden: { opacity: 0, y: 18 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] },
  },
};
