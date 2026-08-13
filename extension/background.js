const api = globalThis.chrome ?? globalThis.browser;

api.runtime.onInstalled.addListener(() => {
  api.storage.local.get("mood", (data) => {
    if (data.mood == null) api.storage.local.set({ mood: "auto" });
  });
});
