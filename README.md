# Mood Pointer

FT–015. The cursor itself is the character. There is no pet — that is Cursorling. Six moods live in the triangle the OS issued at boot.

Author: Ahmad Bukhari · MIT 2026

## Web demo

```bash
npm install
npm run dev
```

The playground is a tiny OS settings panel. Type in `scratch.txt`. Pick a mood in the HUD, or let auto drive it from typing speed, idle time (>4s), and hour of day (night leans nocturnal). Manual HUD always wins. Share with `?mood=feral`.

If `prefers-reduced-motion` is on, you get a static glyph and no trails.

## Chrome / Edge / Brave

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. **Load unpacked**
4. Pick the `extension/` folder

## Firefox

1. Open `about:debugging#/runtime/this-firefox`
2. **Load Temporary Add-on**
3. Select `extension/manifest.json`

The overlay canvas is `pointer-events: none` and does not cancel clicks. Popup sets the mood (`auto` by default) in `chrome.storage.local`.

## Moods

| Mood | Look |
|---|---|
| anxious | 2–6px jitter, pale, nervous dotted trail |
| tender | small heart particles, soft pink |
| nocturnal | glowing cyan teardrop, dim vignette |
| feral | sparks, angular, red-orange, aggressive trail |
| corporate | boring blue arrow, caption “synergy” |
| rainy | blue drips falling from the pointer |

## Webring

[hub](https://fun-toys-alpha.vercel.app) · [prev](https://jigmoji.vercel.app) · [next](https://pixel-penance.vercel.app)
