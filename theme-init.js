// Runs before the page paints: picks the theme used last time, so a light new
// tab never flashes dark (or the other way round) while the settings load.
(function () {
  let pref = "auto";
  try {
    pref = localStorage.getItem("asciiNewtab.theme") || "auto";
  } catch {
    pref = "auto";
  }
  const dark = pref === "dark" || (pref !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const root = document.documentElement;
  root.dataset.theme = dark ? "dark" : "light";
  // The top bar is built by newtab.js; it stays hidden until then, so it fades
  // in once, complete. newtab.js removes this when it has finished starting up.
  root.dataset.booting = "";
})();
