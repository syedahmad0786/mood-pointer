(() => {
  try {
    if (window.top !== window) return;
  } catch {
    return;
  }
  if (document.getElementById("mood-pointer-layer")) return;
  if (!globalThis.MoodPointer) return;

  const canvas = document.createElement("canvas");
  canvas.id = "mood-pointer-layer";
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    width: "100%",
    height: "100%",
    pointerEvents: "none",
    zIndex: "2147483646",
  });
  document.documentElement.append(canvas);

  const engine = globalThis.MoodPointer.mount(canvas, {
    mood: "auto",
    hideCursorClass: "mood-pointer-hide-cursor",
  });

  const api = globalThis.chrome ?? globalThis.browser;
  if (!api?.storage?.local) return;

  function apply(data) {
    engine.setMood(data.mood || "auto");
  }

  const got = api.storage.local.get({ mood: "auto" });
  if (got && typeof got.then === "function") got.then(apply);
  else api.storage.local.get({ mood: "auto" }, apply);

  api.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes.mood) return;
    engine.setMood(changes.mood.newValue || "auto");
  });
})();
