# Waveform studio

A browser app by **EASE** that turns a track into a scrolling, rekordbox-style waveform video for Instagram Reels, TikTok, Shorts and YouTube.

![Waveform studio, light mode](docs/images/studio-light.png)

## Features

- Detailed waveform read from the real audio (sample min/max at 1200 points per second), plus rekordbox-style RGB, 3-Band and Blue colour modes
- Automatic BPM and downbeat detection, with a beat grid, bar lines and rotated bar numbers
- Light and dark themes, built-in palettes and your own saved presets
- Smooth 60 fps preview using the audio clock
- Frame-perfect MP4 export (H.264 + AAC/Opus) via WebCodecs, faster than real time, with In/Out points
- Sizes for Reels (1080×1920), Instagram feed, square, 1080p, 1440p and 4K
- Right-click any slider to type an exact value; one click resets to the default look

## Run it

No install or build step is needed.

- **Locally:** open `index.html` in Chrome or Edge (double-clicking it works).
- **Online:** host the folder on any static host, such as GitHub Pages (Settings → Pages → deploy from the main branch).

Use Chrome or Edge on Windows or Mac for exports with AAC audio, which Instagram prefers.

## Project layout

```
index.html              Page markup; loads the styles and scripts below
css/
  tokens.css            Light/dark UI colours and base styles
  layout.css            Three-column desktop layout, stacked on small screens
  components.css        Header, stat chips, buttons, cards, preview, transport, palettes
  controls.css          Sliders, switches, selects, inputs, colour swatches
  value-editor.css      Slider value pills and the right-click editor
  animations.css        Keyframes and reduced-motion support
js/                     Plain scripts, loaded in this order (they share one scope)
  config.js             Constants, themes, palettes, saved settings
  state.js              Shared playback state
  analysis.js           3-band analysis, sample min/max, BPM detection
  colour.js             Colour maths
  render.js             Waveform tiles, background and frame drawing
  transport.js          Play, pause, seek and the frame loop
  loader.js             Opening audio files and the demo loop
  export.js             MP4 export (WebCodecs + mp4-muxer, MediaRecorder fallback)
  theme-palettes.js     Theme switch, palettes and presets
  ui-controls.js        Stat chips, value pills, right-click editor
  ui-wiring.js          Control events, keyboard shortcuts, drag and drop
  main.js               Start-up and reset to defaults
vendor/mp4-muxer/       mp4-muxer 5.2.2 (MIT), bundled so the app works offline
scripts/
  build-single.mjs      Builds dist/waveform-studio.html, the app as one file
dist/                   One-file build (generated)
docs/images/            Screenshots
```

The scripts are plain `<script>` files rather than ES modules on purpose: browsers block modules on pages opened straight from disk, and this keeps double-click opening working.

## One-file build

```
node scripts/build-single.mjs
```

This writes `dist/waveform-studio.html` with every stylesheet and script inlined. Run it again after changing anything.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| Space | Play / pause |
| ← / → | Back / forward one beat |
| Shift + ← / → | Back / forward one bar |
| C | Cue |
| Home | Back to the start |

## Credits

- [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) by Vanilagy, MIT licence (`vendor/mp4-muxer/LICENSE`)
- Fonts: Geist and Inter from Google Fonts
