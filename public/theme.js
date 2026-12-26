// Runs before the first paint, so the page never flashes in the wrong colours.
// The rest of the theme is in src/theme.ts.
(() => {
  let theme;
  try {
    theme = localStorage.getItem('node-mortem-theme');
  } catch {
    // Storage is blocked. The system decides.
  }
  if (theme !== 'day' && theme !== 'night') {
    theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day';
  }
  document.documentElement.dataset.theme = theme;
})();
