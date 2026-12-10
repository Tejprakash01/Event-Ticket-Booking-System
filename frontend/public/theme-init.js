// Runs before first paint (see index.html). Mirrors src/lib/theme.ts:
// a saved choice wins, otherwise follow the operating system.
(function () {
  try {
    var saved = localStorage.getItem('theme');
    var dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.classList.toggle('dark', dark);
  } catch (e) {
    /* storage blocked: keep the default light theme */
  }
})();
