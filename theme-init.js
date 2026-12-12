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
  document.documentElement.dataset.theme = dark ? "dark" : "light";
})();
