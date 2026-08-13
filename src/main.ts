import "./style.css";
import { animate } from "motion";
import { bindTilt, reducedMotion } from "./studio";
import {
  mountMoodPointer,
  parseMoodFromUrl,
  prefersReducedMotion,
  type Mood,
  type PointerStats,
} from "./pointer";

const canvas = document.querySelector<HTMLCanvasElement>("#mood-layer");
if (!canvas) throw new Error("mood canvas missing");

const initial = parseMoodFromUrl();
const reduced = prefersReducedMotion();

const pointer = mountMoodPointer(canvas, {
  mood: initial,
  reducedMotion: reduced,
  onChange: paintMood,
});

const srcEl = document.getElementById("src");
const resolvedEl = document.getElementById("resolved");
const keysEl = document.getElementById("keys");
const idleEl = document.getElementById("idle");
const hourEl = document.getElementById("hour");
const a11y = document.getElementById("a11y");
if (reduced && a11y) a11y.hidden = false;

function paintMood(stats: PointerStats): void {
  document.documentElement.dataset.mood = stats.resolved;
  document.querySelectorAll<HTMLButtonElement>("[data-mood]").forEach((btn) => {
    const on = btn.dataset.mood === stats.mood;
    btn.setAttribute("aria-checked", on ? "true" : "false");
    btn.classList.toggle("on", on);
  });
  if (srcEl) srcEl.textContent = stats.source.toUpperCase();
  if (resolvedEl) resolvedEl.textContent = stats.resolved.toUpperCase();
}

function paintMeters(): void {
  const s = pointer.getStats();
  if (keysEl) keysEl.textContent = `${s.keysPerSec.toFixed(1)}/s`;
  if (idleEl) idleEl.textContent = `${(s.idleMs / 1000).toFixed(1)}s`;
  if (hourEl) hourEl.textContent = String(s.hour).padStart(2, "0");
}

function setMood(mood: Mood): void {
  pointer.setMood(mood);
  const url = new URL(location.href);
  if (mood === "auto") url.searchParams.delete("mood");
  else url.searchParams.set("mood", mood);
  history.replaceState(null, "", url);
}

document.querySelectorAll<HTMLButtonElement>("[data-mood]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const mood = btn.dataset.mood;
    if (mood) setMood(mood as Mood);
  });
});

paintMood(pointer.getStats());
paintMeters();
setInterval(paintMeters, 120);
bindTilt(document.querySelector(".panel"), 7, 16);
bindTilt(document.querySelector(".hud"), 6, 12);
if (!reducedMotion()) {
  animate(".panel", { opacity: [0, 1], y: [16, 0] }, { duration: 0.55 });
}
