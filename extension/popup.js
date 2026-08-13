const api = globalThis.chrome ?? globalThis.browser;

function apply(data) {
  const id = data.mood || "auto";
  document.querySelectorAll("[data-mood]").forEach((btn) => {
    btn.classList.toggle("on", btn.getAttribute("data-mood") === id);
  });
}

const got = api.storage.local.get({ mood: "auto" });
if (got && typeof got.then === "function") got.then(apply);
else api.storage.local.get({ mood: "auto" }, apply);

document.querySelectorAll("[data-mood]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const mood = btn.getAttribute("data-mood");
    api.storage.local.set({ mood });
    apply({ mood });
  });
});
