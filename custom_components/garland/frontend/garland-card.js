/*
 * garland-card — a Hue-style editor for string lights driven by the Garland integration.
 *
 *   type: custom:garland-card
 *   entity: light.tree_garland          # Garland's light (or the string light, or any Garland entity)
 *   mode: all | colors | effects        # optional, default all
 *   images: { candle: /local/candle.jpg } # optional, your own effect pictures
 *   name: Christmas tree                # optional, default the light's name; false hides it
 *   header: false                       # optional, hide the power / brightness bar
 *
 * Reads the Garland entities on the light's device and calls the garland.* actions.
 * No build step, no dependencies.
 */
const GARLAND_CARD_VERSION = "0.2.0";

const TEXT = {
  en: {
    colours: "Colours", effects: "Effects", palettes: "Palettes", edit: "Edit", done: "Done", add: "New",
    saveInto: (n) => `Save into ‘${n}’`, speed: "Speed", colour: "Colour", standard: "Default", own: "Own colour",
    stop: "Stop", segment: (i) => `Segment ${i}`, pickSegment: (i) => `Pick segment ${i}`, wheel: "Colour wheel",
    effectColour: "Colour of the effect",
    saveNew: "Save current colours as a new palette", paletteTitle: (n) => `Palette ‘${n}’`, placeholder: "Name of your palette",
    save: "Save", cancel: "Cancel", saveName: "Save name", putColours: "Put current colours in", del: "Delete",
    sure: "Sure? Tap again", close: "Close", saved: (n) => `‘${n}’ saved`, renamed: "Name changed",
    deleted: (n) => `‘${n}’ deleted`, updated: (n) => `‘${n}’ updated`, failed: (m) => `Failed: ${m}`,
    step: (s, r) => `a step every ${s} · full round ${r}`,
    sec: "sec", min: "min", hours: "hours", startFx: (n) => `Start ${n}`, stopFx: (n) => `Stop ${n}`,
    notFound: (e) => `No Garland found for ${e}. Add the Garland integration for this light first.`,
    saveCurrent: "Save current colours as a palette",
    power: "On / off", brightness: "Brightness", surprise: "Surprise me",
    styles: { linear: "Linear", scattered: "Scattered", mirrored: "Mirrored" },
    locked: (fx) => `${fx} is on. Your own colours come back when you stop it.`,
    on: "On", off: "Off", unavailable: "Unavailable",
    offline: "The string light can't be reached. Check that it has power, then give it a moment.",
    more: (n) => `Show ${n} more`, less: "Show less",
    ed: { entity: "Light (or any Garland entity of it)", name: "Name (empty: the light's name)", mode: "Show", header: "Power and brightness bar",
      all: "Colours and effects", colors: "Colours only", effects: "Effects only" },
  },
  nl: {
    colours: "Kleuren", effects: "Effecten", palettes: "Paletten", edit: "Bewerken", done: "Klaar", add: "Nieuw",
    saveInto: (n) => `Opslaan in ‘${n}’`, speed: "Snelheid", colour: "Kleur", standard: "Standaard", own: "Eigen kleur",
    stop: "Stop", segment: (i) => `Segment ${i}`, pickSegment: (i) => `Segment ${i} kiezen`, wheel: "Kleurcirkel",
    effectColour: "Kleur van het effect",
    saveNew: "Huidige kleuren opslaan als nieuw palet", paletteTitle: (n) => `Palet ‘${n}’`, placeholder: "Naam van je palet",
    save: "Opslaan", cancel: "Annuleren", saveName: "Naam opslaan", putColours: "Huidige kleuren erin", del: "Verwijderen",
    sure: "Zeker? Tik nog eens", close: "Sluiten", saved: (n) => `‘${n}’ opgeslagen`, renamed: "Naam aangepast",
    deleted: (n) => `‘${n}’ verwijderd`, updated: (n) => `‘${n}’ bijgewerkt`, failed: (m) => `Mislukt: ${m}`,
    step: (s, r) => `elke ${s} een stap · rondje ${r}`,
    sec: "sec", min: "min", hours: "uur", startFx: (n) => `${n} starten`, stopFx: (n) => `${n} stoppen`,
    notFound: (e) => `Geen Garland gevonden voor ${e}. Voeg eerst de Garland-integratie toe voor deze lamp.`,
    saveCurrent: "Huidige kleuren opslaan als palet",
    power: "Aan / uit", brightness: "Helderheid", surprise: "Verras me",
    styles: { linear: "Verloop", scattered: "Verspreid", mirrored: "Gespiegeld" },
    locked: (fx) => `${fx} staat aan. Je eigen kleuren komen terug als je stopt.`,
    on: "Aan", off: "Uit", unavailable: "Niet bereikbaar",
    offline: "De lichtslinger is niet bereikbaar. Kijk of hij stroom heeft en geef hem even.",
    more: (n) => `Nog ${n} tonen`, less: "Minder tonen",
    ed: { entity: "Lamp (of een Garland-entiteit ervan)", name: "Naam (leeg: de naam van de lamp)", mode: "Tonen", header: "Balk met aan/uit en helderheid",
      all: "Kleuren en effecten", colors: "Alleen kleuren", effects: "Alleen effecten" },
  },
};

const FX = {
  slow_rotate: { icon: "mdi:rotate-right", colour: false, speed: 30,
    en: ["Slow drift", "Your own colours slide along very slowly."], nl: ["Langzaam draaien", "Je eigen kleuren schuiven heel langzaam op."] },
  candle: { icon: "mdi:candle", colour: false, en: ["Candle", "Flickers like a real candle."], nl: ["Kaars", "Flakkert zoals een echte kaars."] },
  fireplace: { icon: "mdi:fireplace", colour: false, en: ["Fireplace", "A warm, lively fire."], nl: ["Haardvuur", "Warm, levendig vuur."] },
  sparkle: { icon: "mdi:shimmer", en: ["Sparkle", "Little lights that flash up now and then."], nl: ["Sprankel", "Lichtjes die af en toe fel opflitsen."] },
  glisten: { icon: "mdi:star-four-points-outline", en: ["Glisten", "Soft glistening, like sun on water."], nl: ["Glinster", "Zacht glinsteren, als zon op water."] },
  opal: { icon: "mdi:diamond-stone", en: ["Opal", "Soft, shifting pastel colours."], nl: ["Opaal", "Zachte, wisselende pastelkleuren."] },
  prism: { icon: "mdi:looks", colour: false, en: ["Prism", "Slowly through all the colours."], nl: ["Prisma", "Langzaam door alle kleuren heen."] },
  underwater: { icon: "mdi:waves", en: ["Underwater", "Rippling light, like under water."], nl: ["Onderwater", "Golvend licht, als onder water."] },
  cosmos: { icon: "mdi:orbit", en: ["Cosmos", "Deep colours with twinkling stars."], nl: ["Kosmos", "Diepe kleuren met twinkelende sterren."] },
  sunbeam: { icon: "mdi:white-balance-sunny", en: ["Sunbeam", "Warm rays that swell and fade."], nl: ["Zonnestraal", "Warme stralen die aan- en afzwellen."] },
  enchant: { icon: "mdi:magic-staff", en: ["Enchant", "Dreamy and a little magical."], nl: ["Betoverend", "Dromerig en een beetje magisch."] },
};
const EFFECT_ORDER = ["slow_rotate", "candle", "fireplace", "sparkle", "glisten", "opal", "prism", "underwater", "cosmos", "sunbeam", "enchant"];
const LAMP_FX = EFFECT_ORDER.filter((k) => k !== "slow_rotate");
const DEFAULT_COLOURS = [[0, 100], [40, 100], [120, 100], [220, 100], [280, 100]];
const COUNT = 5;
const PALETTES_SHOWN = 7;  // the rest sits behind "show more"
const DEFAULT_BRIGHTNESS = 60;  // whenever a brightness has to be picked without one known
const STYLES = [["linear", "mdi:gradient-horizontal"], ["scattered", "mdi:dots-horizontal"], ["mirrored", "mdi:flip-horizontal"]];
const MODES = { all: "all", alles: "all", colors: "colors", colours: "colors", kleuren: "colors", effects: "effects", effecten: "effects", effect: "effects" };

// ---------------------------------------------------------------- helpers
const hsvRgb = (h, s) => {
  const S = s / 100;
  const f = (n) => { const k = (n + h / 60) % 6; return 1 - S * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5), f(3), f(1)].map((v) => Math.round(v * 255));
};
const css = (c, a = 1) => { const [r, g, b] = hsvRgb(c[0], c[1]); return a === 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${a})`; };
const isLight = (c) => { const [r, g, b] = hsvRgb(c[0], c[1]); return 0.299 * r + 0.587 * g + 0.114 * b > 150; };
const serialize = (cols) => cols.map(([h, s]) => `${Math.round(h) % 360},${Math.round(s)}`).join(";");
const fit = (cols) => { const c = (cols || []).length ? cols.slice(0, COUNT).map((x) => [Number(x[0]), Number(x[1])]) : DEFAULT_COLOURS.slice(); while (c.length < COUNT) c.push(c[c.length - 1]); return c; };
// slow drift: a step every 5 minutes (0%) to every 12 seconds (100%), same as the integration
const stepSeconds = (p) => Math.round(300 * Math.pow(12 / 300, Math.min(Math.max(p, 0), 100) / 100));
const swatch = (cols) => `conic-gradient(from 200deg, ${cols.map((c) => css(c)).join(", ")}, ${css(cols[0])})`;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const icon = (name, cls) => { const i = el("ha-icon", cls); i.setAttribute("icon", name); return i; };
// a tap you can feel in the Home Assistant app
const buzz = (kind = "light") => window.dispatchEvent(new CustomEvent("haptic", { detail: kind }));
const round = (c) => [Math.round(c[0] * 10) / 10, Math.round(c[1] * 10) / 10];


const STYLE = `
  :host { display: block; container-type: inline-size; --fv-radius: 24px; --fv-tile: rgba(127,127,127,0.12); --fv-tile-hi: rgba(127,127,127,0.2); }
  ha-card {
    display: block; padding: 18px; border: none; border-radius: var(--fv-radius); overflow: hidden;
    background: linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.02) 45%, rgba(0,0,0,0.03) 100%), var(--ha-card-background, var(--card-background-color));
    box-shadow: inset 0 1px 0 rgba(255,255,255,0.10), inset 0 -1px 0 rgba(0,0,0,0.30);
    color: var(--primary-text-color);
    -webkit-tap-highlight-color: transparent;
  }
  button { font: inherit; color: inherit; -webkit-tap-highlight-color: transparent; }
  button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }

  /* ---- layout: switch on narrow cards, side by side on wide ones */
  .switch { display: flex; gap: 4px; padding: 4px; margin: 0 auto 18px; width: max-content; border-radius: 22px; background: var(--fv-tile); }
  .switch button { display: flex; align-items: center; gap: 8px; border: none; background: none; cursor: pointer; padding: 8px 16px; border-radius: 18px; font-size: 14px; font-weight: 600; color: var(--secondary-text-color); transition: background .15s, color .15s; }
  .switch button.on { background: var(--ha-card-background, var(--card-background-color)); color: var(--primary-text-color); box-shadow: 0 1px 4px rgba(0,0,0,0.25); }
  .switch .cw { width: 18px; height: 18px; border-radius: 50%; background: conic-gradient(#f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.3); }
  .switch ha-icon { --mdc-icon-size: 18px; }
  .panes { display: grid; gap: 28px; }
  .pane[hidden] { display: none; }
  .alles .title h2 { display: none; }
  .alles .title { margin-bottom: 0; min-height: 0; }
  @container (min-width: 720px) {
    .switch { display: none; }
    .alles .title h2 { display: block; }
    .alles .title { margin-bottom: 12px; }
    .wheel:not(.small) { width: min(100%, 340px); }
    .panes { grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); }
    .pane[hidden] { display: block; }
  }

  .title { display: flex; align-items: baseline; gap: 10px; margin: 2px 2px 12px; }
  .title h2 { margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.2px; }
  .note { font-size: 12.5px; color: var(--secondary-text-color); }
  .note.warn { color: var(--warning-color, #ffa600); }

  /* ---- colour wheel with pins */
  .wheelbox { position: relative; width: min(100%, 300px); margin: 34px auto 8px; }
  .wheelbox .wheel { margin: 0; width: 100%; z-index: 1; }
  .glow {
    position: absolute; inset: -35%; border-radius: 50%; pointer-events: none; z-index: 0;
    filter: blur(40px) saturate(1.15); transition: opacity .8s ease; animation: breathe 10s ease-in-out infinite;
    -webkit-mask-image: radial-gradient(circle closest-side, #000 55%, transparent 100%); mask-image: radial-gradient(circle closest-side, #000 55%, transparent 100%);
  }
  @keyframes breathe { 0%, 100% { transform: scale(0.98); } 50% { transform: scale(1.02); } }
  .wheel {
    position: relative; width: min(100%, 300px); aspect-ratio: 1; margin: 34px auto 8px; border-radius: 50%;
    background:
      radial-gradient(ellipse 70% 45% at 50% 22%, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0) 100%),
      radial-gradient(circle closest-side, #fff 0%, rgba(255,255,255,0) 100%),
      conic-gradient(from 90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00);
    box-shadow:
      0 10px 30px rgba(0,0,0,0.38),
      inset 0 2px 1px rgba(255,255,255,0.35), inset 0 -3px 6px rgba(0,0,0,0.25),
      inset 0 0 0 1px rgba(255,255,255,0.14), 0 0 0 5px rgba(127,127,127,0.10);
    touch-action: none; cursor: crosshair; user-select: none; -webkit-user-select: none;
    transition: opacity .2s, filter .2s;
  }
  .wheel.small { width: min(100%, 200px); margin-top: 34px; }
  .wheel.small[hidden] { display: none; }
  .wheel.off { opacity: 0.3; filter: saturate(0.3); }
  .pin { position: absolute; width: 30px; height: 30px; margin: -36px 0 0 -15px; transform-origin: 50% 121%; transition: transform .14s ease; touch-action: none; cursor: grab; z-index: 1; }
  .pin .drop { position: absolute; inset: 0; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); border: 3px solid #fff; box-sizing: border-box; box-shadow: -1px 2px 6px rgba(0,0,0,0.45); }
  .pin .num { position: absolute; inset: 0; display: grid; place-items: center; font-size: 13px; font-weight: 700; color: rgba(0,0,0,0.72); }
  .pin.dark .num { color: #fff; }
  .pin.sel { transform: scale(1.22); z-index: 3; }
  .pin.sel .drop { border-color: #fff; box-shadow: -1px 2px 8px rgba(0,0,0,0.55), 0 0 0 3px var(--primary-color); }
  .pin.dragging { cursor: grabbing; transform: scale(1.32); }
  .pin.solo .num { display: none; }

  /* ---- preview strip: the five segments of the string */
  .strip { display: flex; gap: 6px; margin: 18px 2px 0; }
  .seg { flex: 1; height: 26px; border: none; padding: 0; border-radius: 13px; cursor: pointer; font-size: 11px; font-weight: 700; color: rgba(0,0,0,0.55); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.12); transition: transform .12s; }
  .seg.dark { color: rgba(255,255,255,0.85); }
  .seg.sel { box-shadow: 0 0 0 2px var(--ha-card-background, var(--card-background-color)), 0 0 0 4px var(--primary-color); }
  .seg:active { transform: scale(0.95); }

  /* ---- palettes as round swatches */
  .subhead { display: flex; align-items: center; gap: 8px; margin: 24px 2px 12px; }
  .subhead .lbl { font-size: 15px; font-weight: 700; }
  .spacer { flex: 1; }
  button.link { border: none; background: var(--fv-tile); font-size: 13px; font-weight: 600; padding: 6px 12px; border-radius: 15px; cursor: pointer; white-space: nowrap; }
  button.link.on, button.link.save { background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .pals { display: grid; grid-template-columns: repeat(auto-fill, minmax(74px, 1fr)); gap: 14px 6px; }
  .pal { display: flex; flex-direction: column; align-items: center; gap: 7px; border: none; background: none; padding: 0; cursor: pointer; min-width: 0; }
  .pal .sw { position: relative; width: 56px; height: 56px; border-radius: 50%; display: grid; place-items: center; color: #fff; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.15), 0 3px 10px rgba(0,0,0,0.3); transition: transform .12s, box-shadow .15s; }
  .pal .sw::after { content: ""; position: absolute; inset: 0; border-radius: 50%; background: radial-gradient(circle at 35% 30%, rgba(255,255,255,0.45), rgba(255,255,255,0) 55%); }
  .pal .sw ha-icon { --mdc-icon-size: 22px; filter: drop-shadow(0 1px 2px rgba(0,0,0,0.6)); z-index: 1; }
  .pal .nm { font-size: 12.5px; font-weight: 600; text-align: center; line-height: 1.2; max-width: 100%; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; hyphens: auto; -webkit-hyphens: auto; overflow-wrap: anywhere; }
  .pal:active .sw { transform: scale(0.94); }
  .pal.active .sw { box-shadow: 0 0 0 3px var(--ha-card-background, var(--card-background-color)), 0 0 0 5px var(--primary-color), 0 3px 10px rgba(0,0,0,0.3); }
  .pal.add .sw { background: var(--fv-tile); box-shadow: inset 0 0 0 2px var(--divider-color, rgba(255,255,255,0.18)); color: var(--primary-text-color); }
  .pal.add .sw::after { display: none; }
  .pal .badge { position: absolute; top: -3px; right: -3px; width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; background: var(--primary-color); color: #fff; z-index: 2; box-shadow: 0 1px 3px rgba(0,0,0,0.4); }
  .pal .badge ha-icon { --mdc-icon-size: 14px; filter: none; }
  .pal.editing .sw { box-shadow: 0 0 0 3px var(--ha-card-background, var(--card-background-color)), 0 0 0 5px var(--primary-color); }

  .editor { margin-top: 16px; padding: 14px; border-radius: 18px; background: var(--fv-tile); display: grid; gap: 12px; animation: pop .16s ease; }
  .editor[hidden] { display: none; }
  .editor .etitle { font-size: 13px; font-weight: 700; color: var(--secondary-text-color); }
  .editor input { font: inherit; font-size: 15px; padding: 11px 14px; border-radius: 14px; border: none; outline: none; background: var(--fv-tile-hi); color: var(--primary-text-color); }
  .editor input:focus { box-shadow: inset 0 0 0 2px var(--primary-color); }
  .btns { display: flex; flex-wrap: wrap; gap: 8px; }
  button.act { border: none; font-size: 14px; font-weight: 600; padding: 9px 16px; border-radius: 18px; cursor: pointer; background: var(--fv-tile-hi); }
  button.act.primary { background: var(--primary-color); color: var(--text-primary-color, #fff); }
  button.act.danger { background: var(--error-color, #db4437); color: #fff; }
  .msg { font-size: 12.5px; color: var(--secondary-text-color); margin: 10px 2px 0; min-height: 1em; }

  /* ---- effect tiles, like the Hue app */
  .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(148px, 1fr)); gap: 10px; }
  .tile { position: relative; display: flex; flex-direction: column; border: none; padding: 0; border-radius: 16px; overflow: hidden; cursor: pointer; background: var(--fv-tile); text-align: left; transition: transform .12s ease, box-shadow .15s; }
  .tile:active { transform: scale(0.97); }
  .tile .pic { position: relative; aspect-ratio: 16 / 10; background: var(--fv-tile-hi) center / cover no-repeat; }
  .tile .pic::after { content: ""; position: absolute; inset: 0; background: linear-gradient(to bottom, rgba(0,0,0,0) 55%, rgba(0,0,0,0.25)); }
  .tile .pic ha-icon { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); --mdc-icon-size: 34px; opacity: 0.5; }
  .tile .bar { display: flex; align-items: center; gap: 8px; padding: 9px 9px 9px 12px; min-height: 30px; }
  .tile .tname { flex: 1; font-size: 13.5px; font-weight: 600; line-height: 1.2; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .tile .play { flex: none; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: var(--fv-tile-hi); transition: background .15s, color .15s; }
  .tile .play ha-icon { --mdc-icon-size: 18px; }
  .tile::after { content: ""; position: absolute; inset: 0; border-radius: 16px; pointer-events: none; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.06); transition: box-shadow .15s; }
  .tile.active::after { box-shadow: inset 0 0 0 2.5px var(--primary-color); }
  @media (hover: hover) { .tile:hover .pic { filter: brightness(1.08); } .pal:hover .sw { transform: scale(1.05); } .tile:hover .play { background: rgba(127,127,127,0.32); } .tile.active:hover .play { background: var(--primary-color); } }
  .tile.active .play { background: var(--primary-color); color: var(--text-primary-color, #fff); }

  /* ---- settings of the active effect */
  .sheet { position: relative; grid-column: 1 / -1; margin: 4px 0 6px; padding: 16px; border-radius: 20px; background: var(--fv-tile-hi); animation: pop .18s ease; }
  .sheet::before { content: ""; position: absolute; top: -8px; left: calc(var(--caret, 50%) - 9px); border: 9px solid transparent; border-top: none; border-bottom-color: var(--fv-tile-hi); transition: left .2s ease; }
  .sheet[hidden] { display: none; }
  .fxhead { display: flex; align-items: center; gap: 12px; }
  .fxicon { flex: none; width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .fxicon ha-icon { --mdc-icon-size: 22px; }
  .fxname { font-size: 17px; font-weight: 700; }
  .fxtext { font-size: 13px; color: var(--secondary-text-color); margin-top: 1px; }
  .stop { flex: none; margin-left: auto; display: flex; align-items: center; gap: 4px; border: none; cursor: pointer; padding: 8px 14px 8px 10px; border-radius: 18px; background: var(--fv-tile); font-size: 13.5px; font-weight: 600; }
  .stop ha-icon { --mdc-icon-size: 18px; }
  .lblrow { display: flex; align-items: baseline; justify-content: space-between; margin: 18px 2px 8px; }
  .lblrow .lbl { font-size: 14px; font-weight: 700; }
  .lblrow .val { font-size: 13px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
  .speed { display: flex; align-items: center; gap: 10px; color: var(--secondary-text-color); }
  .speed ha-icon { --mdc-icon-size: 20px; flex: none; }
  input[type=range] {
    -webkit-appearance: none; appearance: none; flex: 1; height: 36px; border-radius: 18px; margin: 0; cursor: pointer;
    background: linear-gradient(to right, rgba(var(--rgb-primary-color, 3,169,244), 0.55) var(--p, 50%), var(--fv-tile) var(--p, 50%));
  }
  input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 6px; height: 24px; border-radius: 3px; background: #fff; box-shadow: 0 0 4px rgba(0,0,0,0.5); }
  input[type=range]::-moz-range-thumb { width: 6px; height: 24px; border: none; border-radius: 3px; background: #fff; }
  .chips { display: flex; gap: 8px; flex-wrap: wrap; }
  .chip { display: flex; align-items: center; gap: 8px; border: none; font-size: 14px; font-weight: 600; padding: 8px 14px 8px 8px; border-radius: 20px; cursor: pointer; background: var(--fv-tile); }
  .chip .dotc { width: 22px; height: 22px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.25); }
  .chip.on { box-shadow: inset 0 0 0 2px var(--primary-color); background: rgba(var(--rgb-primary-color, 3,169,244), 0.18); }
  .colour[hidden] { display: none; }

  @keyframes pop { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }

  /* header: power, brightness (over your colours), surprise */
  .hdr { display: flex; align-items: center; gap: 10px; margin: 0 0 18px; }
  .pwr, .shuf { flex: none; width: 44px; height: 44px; border-radius: 50%; border: none; cursor: pointer; display: grid; place-items: center; background: var(--fv-tile); color: var(--secondary-text-color); transition: background .15s, color .15s, box-shadow .15s; }
  .pwr.on { background: var(--primary-color); color: var(--text-primary-color, #fff); box-shadow: 0 0 12px color-mix(in srgb, var(--primary-color) 45%, transparent); }
  .pwr ha-icon, .shuf ha-icon { --mdc-icon-size: 22px; }
  .pwr:active, .shuf:active { transform: scale(0.94); }
  .briwrap { position: relative; flex: 1; min-width: 0; display: flex; }
  .bglow {
    position: absolute; inset: -6px -4px; border-radius: 26px; pointer-events: none; opacity: .32; filter: blur(12px);
    -webkit-mask-image: linear-gradient(90deg, #000 calc(var(--b, 0%) - 3%), transparent calc(var(--b, 0%) + 2%));
    mask-image: linear-gradient(90deg, #000 calc(var(--b, 0%) - 3%), transparent calc(var(--b, 0%) + 2%));
    transition: opacity .4s;
  }
  .briwrap.off .bglow { opacity: 0; }
  .bri { position: relative; flex: 1; min-width: 0; height: 44px; border-radius: 22px; overflow: hidden; background: var(--fv-tile); }
  .bri .grad { position: absolute; inset: 0; opacity: .95; transition: opacity .2s; }
  .bri.off .grad { opacity: .15; }
  /* the part above the current brightness sits in the dark */
  .bri .fill { position: absolute; inset: 0 0 0 var(--b, 0%); background: rgba(0,0,0,0.68); box-shadow: inset 2px 0 0 rgba(255,255,255,0.9), inset 10px 0 12px -6px rgba(0,0,0,0.45); transition: left .1s; }
  .bri.off .fill { display: none; }
  .bri input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; touch-action: none; }
  .bri .bl { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 700; color: #fff; text-shadow: 0 1px 3px rgba(0,0,0,0.7); pointer-events: none; font-variant-numeric: tabular-nums; }
  .bri .bl ha-icon { --mdc-icon-size: 18px; }
  /* linear / scattered / mirrored */
  .styles { display: flex; gap: 4px; padding: 4px; margin: 14px 2px 0; border-radius: 18px; background: var(--fv-tile); }
  .styles button { flex: 1; min-width: 0; display: flex; align-items: center; justify-content: center; gap: 6px; border: none; background: none; cursor: pointer; padding: 7px 6px; border-radius: 14px; font-size: 13px; font-weight: 600; color: var(--secondary-text-color); transition: background .15s, color .15s; }
  .styles button.on { background: var(--ha-card-background, var(--card-background-color)); color: var(--primary-text-color); box-shadow: 0 1px 4px rgba(0,0,0,0.25); }
  .styles ha-icon { --mdc-icon-size: 16px; flex: none; }
  .styles span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  /* while a lamp effect runs, your own colours wait */
  .lockbar { display: flex; align-items: center; gap: 10px; margin: 0 2px 14px; padding: 10px 10px 10px 14px; border-radius: 16px; background: var(--fv-tile-hi); font-size: 13px; line-height: 1.3; }
  .lockbar[hidden] { display: none; }
  .lockbar > ha-icon { --mdc-icon-size: 20px; color: var(--primary-color); flex: none; }
  .lockbar span { flex: 1; }
  .lockbar .stop { margin-left: 0; }
  .edit { transition: opacity .2s, filter .2s; }
  .edit.locked { opacity: .35; filter: saturate(.4); pointer-events: none; }

  /* which light this is */
  .namerow { display: flex; align-items: center; gap: 8px; margin: 0 2px 14px; min-width: 0; }
  .namerow ha-icon { --mdc-icon-size: 20px; color: var(--secondary-text-color); flex: none; }
  .lname { font-size: 18px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .lstate { margin-left: auto; flex: none; font-size: 13px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; max-width: 55%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  /* string light unplugged or out of reach */
  .offline { display: flex; align-items: center; gap: 10px; margin: 0 2px 16px; padding: 12px 14px; border-radius: 16px; font-size: 13px; line-height: 1.35;
    background: color-mix(in srgb, var(--warning-color, #ffa600) 16%, transparent); }
  .offline[hidden] { display: none; }
  .offline ha-icon { --mdc-icon-size: 20px; color: var(--warning-color, #ffa600); flex: none; }
  .panes.dim { opacity: .4; filter: saturate(.3); pointer-events: none; }
  .pwr:disabled, .bri input:disabled { cursor: default; }
  .pwr:disabled, .shuf:disabled { opacity: .5; cursor: default; }
  /* palettes: show more */
  .more { display: block; margin: 14px auto 0; border: none; background: var(--fv-tile); font-size: 13px; font-weight: 600; padding: 7px 16px; border-radius: 15px; cursor: pointer; color: var(--secondary-text-color); }
  .more[hidden] { display: none; }
  .wheel:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 4px; }
`;

class GarlandCard extends HTMLElement {
  static getConfigElement() { return document.createElement("garland-card-editor"); }

  static getStubConfig(hass) {
    const ents = Object.values((hass && hass.entities) || {}).filter((x) => x.platform === "garland");
    const e = ents.find((x) => x.entity_id.startsWith("light.")) || ents.find((x) => x.translation_key === "colors");
    return { entity: e ? e.entity_id : "" };
  }

  setConfig(config) {
    if (!config || !config.entity) throw new Error("Set 'entity': your string light, or any Garland entity of it");
    const mode = MODES[String(config.mode || "all").toLowerCase()];
    if (!mode) throw new Error("mode must be 'all', 'colors' or 'effects'");
    this._cfg = { images: {}, ...config, mode };
    this._built = false;
    this._ids = null;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = "";
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._cfg) return;
    if (!this._ids) this._ids = this._resolve();
    if (!this._ids) { this._showMissing(); return; }
    if (!this._built) this._build();
    this._update();
  }

  getCardSize() { return 12; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  // which Garland belongs to the configured entity: same device, platform garland
  _resolve() {
    const ents = this._hass.entities || {};
    const own = ents[this._cfg.entity];
    if (!own) return null;
    const mine = own.platform === "garland" ? Object.values(ents).filter((x) => x.platform === "garland" && x.device_id === own.device_id)
      : Object.values(ents).filter((x) => x.platform === "garland" && own.device_id && x.device_id === own.device_id);
    const by = (key) => (mine.find((x) => x.translation_key === key) || {}).entity_id;
    const ids = { sensor: by("colors"), effect: by("effect"), style: by("gradient_style") };
    return ids.sensor ? ids : null;
  }

  _showMissing() {
    if (this._missingShown) return;
    this._missingShown = true;
    const root = this.shadowRoot;
    root.innerHTML = "";
    const style = el("style"); style.textContent = STYLE; root.appendChild(style);
    const card = el("ha-card"); card.append(el("div", "note warn", this._t.notFound(this._cfg.entity))); root.appendChild(card);
  }

  get _lang() { const l = (this._hass && ((this._hass.locale && this._hass.locale.language) || this._hass.language)) || "en"; return l.startsWith("nl") ? "nl" : "en"; }
  get _t() { return TEXT[this._lang]; }
  _fxName(key) { return FX[key] ? FX[key][this._lang][0] : key; }
  get _attrs() { const s = this._hass.states[this._ids.sensor]; return (s && s.attributes) || {}; }
  get _effect() { return this._attrs.effect || "none"; }
  get _light() { return this._attrs.light; }

  _call(service, data) {
    return this._hass.callService("garland", service, { entity_id: this._ids.sensor, ...data })
      .catch((e) => { this._toast(this._t.failed(e.message || e)); throw e; });
  }
  _toast(text) {
    if (!this._msg) return;
    this._msg.textContent = text;
    clearTimeout(this._msgT);
    this._msgT = setTimeout(() => { this._msg.textContent = ""; }, 4000);
  }

  // ---------------------------------------------------------------- build
  _build() {
    const root = this.shadowRoot;
    root.innerHTML = "";
    const style = el("style"); style.textContent = STYLE; root.appendChild(style);
    const card = el("ha-card"); root.appendChild(card);
    const mode = this._cfg.mode;
    const t = this._t;
    card.setAttribute("lang", this._lang);
    card.classList.add(mode === "all" ? "alles" : mode);
    if (this._cfg.name !== false) {
      const nr = el("div", "namerow");
      this._nameEl = el("span", "lname"); this._stateEl = el("span", "lstate");
      nr.append(icon("mdi:string-lights"), this._nameEl, this._stateEl);
      card.append(nr);
    }
    if (this._cfg.header !== false) this._buildHeader(card);
    this._offline = el("div", "offline"); this._offline.hidden = true;
    this._offline.append(icon("mdi:lan-disconnect"), el("span", null, t.offline));
    card.append(this._offline);
    this._hasKleuren = mode !== "effects";
    this._hasEffecten = mode !== "colors";
    if (mode === "all") {
      const sw = el("div", "switch");
      this._tabK = el("button"); this._tabK.append(el("span", "cw"), el("span", null, t.colours));
      this._tabE = el("button"); this._tabE.append(icon("mdi:creation"), el("span", null, t.effects));
      this._tabK.addEventListener("click", () => this._showTab("kleuren"));
      this._tabE.addEventListener("click", () => this._showTab("effecten"));
      sw.append(this._tabK, this._tabE);
      card.append(sw);
    }
    const panes = el("div", "panes"); card.append(panes); this._panes = panes;
    if (this._hasKleuren) { this._paneK = el("div", "pane"); panes.append(this._paneK); this._buildKleuren(this._paneK); }
    if (this._hasEffecten) { this._paneE = el("div", "pane"); panes.append(this._paneE); this._buildEffecten(this._paneE); }
    this._msg = el("div", "msg"); card.append(this._msg);
    this._built = true;
    if (mode === "all") this._showTab(LAMP_FX.includes(this._effect) ? "effecten" : "kleuren");
  }

  // power, brightness over a gradient of your colours, and "surprise me"
  _buildHeader(card) {
    const t = this._t;
    const hdr = el("div", "hdr");
    this._pwr = el("button", "pwr"); this._pwr.title = t.power; this._pwr.setAttribute("aria-label", t.power); this._pwr.append(icon("mdi:power"));
    this._pwr.addEventListener("click", () => { buzz(); this._hass.callService("light", "toggle", { entity_id: this._light }).catch((e) => this._toast(t.failed(e.message || e))); });
    this._bri = el("div", "bri");
    this._briGrad = el("div", "grad"); this._briFill = el("div", "fill");
    this._briLbl = el("span", "bl"); this._briLbl.append(icon("mdi:brightness-6"), el("span"));
    this._briIn = el("input"); this._briIn.type = "range"; this._briIn.min = 1; this._briIn.max = 100; this._briIn.step = 1;
    this._briIn.setAttribute("aria-label", t.brightness);
    this._briIn.addEventListener("input", () => { this._briSliding = true; this._showBri(Number(this._briIn.value), true); });
    this._briIn.addEventListener("change", () => { this._briSliding = false; this._setBrightness(Number(this._briIn.value)); });
    this._bri.append(this._briGrad, this._briFill, this._briLbl, this._briIn);
    const shuf = el("button", "shuf"); shuf.title = t.surprise; shuf.setAttribute("aria-label", t.surprise); shuf.append(icon("mdi:shuffle-variant"));
    shuf.addEventListener("click", () => { buzz(); this._call("surprise", {}).then(() => this._wake()).catch(() => {}); });
    this._shuf = shuf;
    // a soft glow under the lit part of the bar
    this._briWrap = el("div", "briwrap"); this._briGlow = el("div", "bglow");
    this._briWrap.append(this._briGlow, this._bri);
    hdr.append(this._pwr, this._briWrap, shuf);
    card.append(hdr);
  }

  _showBri(pct, on) {
    this._bri.classList.toggle("off", !on);
    this._briWrap.classList.toggle("off", !on);
    this._briWrap.style.setProperty("--b", `${pct}%`);
    this._briLbl.lastChild.textContent = on ? `${Math.round(pct)}%` : this._t.off;
  }

  // the light itself: on/off, brightness (the last one known, else 60%), reachable or not
  get _lamp() {
    const st = this._hass.states[this._light];
    const avail = !!st && st.state !== "unavailable" && st.state !== "unknown";
    const on = avail && st.state === "on";
    if (on && st.attributes.brightness) this._lastPct = Math.max(1, Math.round(st.attributes.brightness / 255 * 100));
    return { st, avail, on, pct: this._lastPct || DEFAULT_BRIGHTNESS };
  }

  _setBrightness(pct) {
    buzz("selection");
    this._hass.callService("light", "turn_on", { entity_id: this._light, brightness_pct: Math.round(pct) })
      .catch((e) => this._toast(this._t.failed(e.message || e)));
  }

  // picking colours, a palette or an effect while the light is off also turns it on (at its last brightness)
  _wake() {
    const { avail, on } = this._lamp;
    if (!avail || on || this._waking) return;
    this._waking = true; setTimeout(() => { this._waking = false; }, 3000);
    this._hass.callService("light", "turn_on", { entity_id: this._light }).catch((e) => this._toast(this._t.failed(e.message || e)));
  }

  _updateLight() {
    const { st, avail, on, pct } = this._lamp;
    const cols = fit(this._attrs.hs_colors);
    if (this._nameEl) {
      this._nameEl.textContent = (typeof this._cfg.name === "string" && this._cfg.name) || (st && st.attributes.friendly_name) || this._light || "";
      const fx = this._effect;
      const what = FX[fx] ? this._fxName(fx) : (this._attrs.palette || this._t.on);
      this._stateEl.textContent = !avail ? this._t.unavailable : on ? `${what} · ${pct}%` : this._t.off;
    }
    this._offline.hidden = avail;
    this._panes.classList.toggle("dim", !avail);
    this._panes.inert = !avail;
    if (this._pwr) {
      this._pwr.disabled = !avail; this._shuf.disabled = !avail;
      this._pwr.classList.toggle("on", on);
      this._pwr.setAttribute("aria-pressed", String(on));
      this._briGrad.style.background = this._briGlow.style.background = `linear-gradient(90deg, ${cols.map((c) => css(c)).join(", ")})`;
      this._briIn.disabled = !avail;
      if (!this._briSliding) { this._briIn.value = pct; this._showBri(pct, on); }
    }
    if (this._fxBri && !this._fxBriSliding) { this._fxBri.value = pct; this._showFxBri(pct, on); }
  }

  _showTab(tab) {
    this._tab = tab;
    this._tabK.classList.toggle("on", tab === "kleuren");
    this._tabE.classList.toggle("on", tab === "effecten");
    this._paneK.hidden = tab !== "kleuren";
    this._paneE.hidden = tab !== "effecten";
    if (tab === "effecten") requestAnimationFrame(() => this._placeSheet());
  }

  _title(pane, text) {
    const t = el("div", "title"); const h = el("h2", null, text); t.append(h); pane.append(t); return t;
  }

  _buildKleuren(pane) {
    const t = this._t;
    this._sel = 0;
    this._cols = DEFAULT_COLOURS.slice();
    this._title(pane, t.colours);
    this._lock = el("div", "lockbar"); this._lock.hidden = true;
    this._lockText = el("span");
    const stopFx = el("button", "stop"); stopFx.append(icon("mdi:stop"), el("span", null, t.stop));
    stopFx.addEventListener("click", () => this._call("set_effect", { effect: "none" }).catch(() => {}));
    this._lock.append(icon("mdi:creation"), this._lockText, stopFx);
    pane.append(this._lock);
    const edit = el("div", "edit"); this._edit = edit; pane.append(edit);
    pane = edit;
    this._w = this._wheel(false);
    const wb = el("div", "wheelbox"); this._glow = el("div", "glow");
    wb.append(this._glow, this._w); pane.append(wb);
    this._strip = el("div", "strip"); pane.append(this._strip);
    for (let i = 0; i < COUNT; i++) {
      const b = el("button", "seg", String(i + 1)); b.title = t.segment(i + 1); b.setAttribute("aria-label", t.pickSegment(i + 1));
      b.addEventListener("click", () => { this._sel = i; this._drawColours(); });
      this._strip.append(b);
    }
    const styles = el("div", "styles"); this._styleBtns = {};
    for (const [key, ic] of STYLES) {
      const b = el("button"); b.append(icon(ic), el("span", null, t.styles[key]));
      b.addEventListener("click", () => { buzz("selection"); this._setStyle(key); });
      this._styleBtns[key] = b; styles.append(b);
    }
    pane.append(styles);
    const sh = el("div", "subhead");
    sh.append(el("span", "lbl", t.palettes), el("span", "spacer"));
    this._updBtn = el("button", "link save"); this._updBtn.hidden = true;
    this._updBtn.addEventListener("click", () => this._saveInto(this._loaded));
    this._editBtn = el("button", "link", t.edit);
    this._editBtn.addEventListener("click", () => { this._editMode = !this._editMode; this._editing = null; this._closeEditor(); this._drawPalettes(); });
    sh.append(this._updBtn, this._editBtn);
    pane.append(sh);
    this._pals = el("div", "pals"); pane.append(this._pals);
    this._moreBtn = el("button", "more"); this._moreBtn.hidden = true;
    this._moreBtn.addEventListener("click", () => { this._showAll = !this._showAll; this._drawPalettes(); });
    pane.append(this._moreBtn);
    this._editor = el("div", "editor"); this._editor.hidden = true; pane.append(this._editor);
    this._items = [];
  }

  _buildEffecten(pane) {
    const t = this._t;
    this._title(pane, t.effects);
    this._tiles = el("div", "tiles");
    this._tileEls = {};
    for (const key of EFFECT_ORDER) {
      const meta = FX[key];
      const tile = el("button", "tile");
      const pic = el("div", "pic");
      const img = (this._cfg.images && this._cfg.images[key]) || `/garland/images/${key}.jpg`;
      const ic = icon(meta.icon); pic.append(ic);
      // the icon stays as a fallback until the picture has loaded
      const probe = new Image();
      probe.onload = () => { pic.style.backgroundImage = `url("${img}")`; ic.remove(); };
      probe.src = img;
      const bar = el("div", "bar");
      const play = el("span", "play"); play.append(icon("mdi:play"));
      bar.append(el("span", "tname", this._fxName(key)), play);
      tile.append(pic, bar);
      tile.addEventListener("click", () => {
        buzz();
        const start = this._effect !== key;
        this._call("set_effect", { effect: start ? key : "none" }).then(() => { if (start) this._wake(); }).catch(() => {});
      });
      this._tileEls[key] = tile;
      this._tiles.append(tile);
    }
    pane.append(this._tiles);
    if (window.ResizeObserver) { this._ro = new ResizeObserver(() => this._placeSheet()); this._ro.observe(this._tiles); }

    const sheet = el("div", "sheet"); this._sheet = sheet; sheet.hidden = true;
    const head = el("div", "fxhead");
    this._fxIcon = el("div", "fxicon"); this._fxIcon.append(icon("mdi:creation"));
    const tx = el("div"); this._fxName_ = el("div", "fxname"); this._fxText = el("div", "fxtext"); tx.append(this._fxName_, this._fxText);
    const stop = el("button", "stop"); stop.append(icon("mdi:stop"), el("span", null, t.stop));
    stop.addEventListener("click", () => this._call("set_effect", { effect: "none" }).catch(() => {}));
    head.append(this._fxIcon, tx, stop); sheet.append(head);

    const lr = el("div", "lblrow"); lr.append(el("span", "lbl", t.speed)); this._val = el("span", "val"); lr.append(this._val); sheet.append(lr);
    const sp = el("div", "speed");
    this._range = el("input"); this._range.type = "range"; this._range.min = 0; this._range.max = 100; this._range.step = 1;
    sp.append(icon("mdi:snail"), this._range, icon("mdi:rabbit")); sheet.append(sp);
    this._range.addEventListener("input", () => { this._sliding = true; this._showSpeed(Number(this._range.value)); });
    this._range.addEventListener("change", () => { this._sliding = false; this._saveEffect({ speed: Number(this._range.value) }); });

    const lb = el("div", "lblrow"); lb.append(el("span", "lbl", t.brightness)); this._fxBriVal = el("span", "val"); lb.append(this._fxBriVal); sheet.append(lb);
    const bp = el("div", "speed");
    this._fxBri = el("input"); this._fxBri.type = "range"; this._fxBri.min = 1; this._fxBri.max = 100; this._fxBri.step = 1;
    this._fxBri.className = "fxbri"; this._fxBri.setAttribute("aria-label", t.brightness);
    bp.append(icon("mdi:brightness-5"), this._fxBri, icon("mdi:brightness-7")); sheet.append(bp);
    this._fxBri.addEventListener("input", () => { this._fxBriSliding = true; this._showFxBri(Number(this._fxBri.value), true); });
    this._fxBri.addEventListener("change", () => { this._fxBriSliding = false; this._setBrightness(Number(this._fxBri.value)); });

    const col = el("div", "colour"); this._colourBox = col;
    const lr2 = el("div", "lblrow"); lr2.append(el("span", "lbl", t.colour)); col.append(lr2);
    const chips = el("div", "chips");
    this._chipStd = el("button", "chip"); const d1 = el("span", "dotc"); d1.style.background = "conic-gradient(#ffb347, #ff6b3d, #ffd56b, #ffb347)"; this._chipStd.append(d1, el("span", null, t.standard));
    this._chipOwn = el("button", "chip"); this._ownDot = el("span", "dotc"); this._chipOwn.append(this._ownDot, el("span", null, t.own));
    this._chipStd.addEventListener("click", () => this._saveEffect({ tint: null }));
    this._chipOwn.addEventListener("click", () => this._saveEffect({ tint: this._tint || this._lastTint || [40, 70] }));
    chips.append(this._chipStd, this._chipOwn); col.append(chips);
    this._ew = this._wheel(true); col.append(this._ew);
    sheet.append(col);
    this._tiles.append(sheet);
  }

  // the settings open right under the row of the active tile, with a little arrow pointing at it
  _placeSheet() {
    if (!this._sheet || this._sheet.hidden) return;
    const idx = EFFECT_ORDER.indexOf(this._seenFx);
    if (idx < 0) return;
    const tpl = getComputedStyle(this._tiles).gridTemplateColumns;
    const cols = tpl && tpl !== "none" ? tpl.split(" ").filter(Boolean).length : 1;
    const rowEnd = Math.min(EFFECT_ORDER.length - 1, Math.floor(idx / cols) * cols + cols - 1);
    const after = this._tileEls[EFFECT_ORDER[rowEnd]];
    if (after.nextSibling !== this._sheet) after.after(this._sheet);
    this._sheet.style.setProperty("--caret", `${((idx % cols) + 0.5) / cols * 100}%`);
  }

  // ---------------------------------------------------------------- wheel
  _wheel(small) {
    const w = el("div", small ? "wheel small" : "wheel");
    w.setAttribute("role", "slider");
    w.setAttribute("aria-label", small ? this._t.effectColour : this._t.wheel);
    w.addEventListener("pointerdown", (ev) => {
      const pin = ev.target.closest(".pin");
      if (pin && !small) this._sel = Number(pin.dataset.i);
      w.setPointerCapture(ev.pointerId);
      this._drag = w;
      this._pick(w, ev, "start");
      ev.preventDefault();
    });
    w.addEventListener("pointermove", (ev) => { if (this._drag === w) this._pick(w, ev, "move"); });
    const end = (ev) => { if (this._drag !== w) return; this._drag = null; this._pick(w, ev, "end"); };
    w.addEventListener("pointerup", end);
    w.addEventListener("pointercancel", end);
    if (!small) {
      // arrows: left/right turn the colour, up/down make it richer or paler; 1–5 pick a segment
      w.tabIndex = 0;
      w.addEventListener("keydown", (ev) => {
        if (/^[1-5]$/.test(ev.key)) { this._sel = Number(ev.key) - 1; this._drawColours(); ev.preventDefault(); return; }
        const step = ev.shiftKey ? 15 : 5;
        const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[ev.key];
        if (!d) return;
        ev.preventDefault();
        const [h, sat] = this._cols[this._sel];
        this._loaded = null;
        this._setColour(this._sel, [(h + d[0] + 360) % 360, Math.min(100, Math.max(0, sat + d[1]))], "move");
      });
    }
    return w;
  }

  _pick(w, ev, phase) {
    const r = w.getBoundingClientRect();
    const dx = (ev.clientX - (r.left + r.width / 2)) / (r.width / 2);
    const dy = (ev.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const h = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
    const s = Math.min(1, Math.hypot(dx, dy)) * 100;
    if (w === this._w) {
      if (phase === "start") this._loaded = null;
      this._setColour(this._sel, [h, s], phase);
    } else this._setTint([h, s], phase);
  }

  _placePins(w, cols, sel, dragging) {
    let pins = [...w.querySelectorAll(".pin")];
    while (pins.length < cols.length) {
      const p = el("div", "pin"); p.dataset.i = pins.length; p.append(el("div", "drop"), el("div", "num"));
      w.appendChild(p); pins = [...w.querySelectorAll(".pin")];
    }
    pins.forEach((p, i) => {
      const c = cols[i];
      if (!c) { p.style.display = "none"; return; }
      p.style.display = "";
      const a = c[0] * Math.PI / 180, rr = c[1] / 100 * 50;
      p.style.left = `${50 + rr * Math.cos(a)}%`;
      p.style.top = `${50 + rr * Math.sin(a)}%`;
      p.firstChild.style.background = css(c);
      p.classList.toggle("dark", !isLight(c));
      p.classList.toggle("solo", cols.length === 1);
      p.classList.toggle("sel", cols.length > 1 && i === sel);
      p.classList.toggle("dragging", !!dragging && i === sel);
      p.lastChild.textContent = String(i + 1);
    });
  }

  // ---------------------------------------------------------------- update from HA
  _update() {
    this._updateLight();
    if (this._hasKleuren) this._updateKleuren();
    if (this._hasEffecten) this._updateEffecten();
  }

  _updateKleuren() {
    const a = this._attrs;
    const items = (a.palettes || []).map((p) => ({ uid: p.name, name: p.name, icon: p.icon || "", cols: fit(p.colors) }));
    const itemsKey = JSON.stringify(items);
    if (itemsKey !== this._itemsKey) { this._itemsKey = itemsKey; this._items = items; }
    const text = serialize(fit(a.hs_colors));
    if (this._drag !== this._w && text !== this._seenText) {
      this._seenText = text;
      // while our own write is on its way, only accept the echo of that write
      if (!this._pending || text === this._lastWritten) {
        this._cols = fit(a.hs_colors);
        if (text !== this._lastWritten) this._loaded = a.palette || null;
      }
    }
    if (a.palette && !this._pending && this._drag !== this._w) this._loaded = a.palette;
    this._drawColours();
    const fx = this._effect;
    const lampFx = LAMP_FX.includes(fx);
    this._lock.hidden = !lampFx;
    this._edit.classList.toggle("locked", lampFx);
    this._edit.inert = lampFx;
    if (lampFx) this._lockText.textContent = this._t.locked(this._fxName(fx));
    for (const [key, b] of Object.entries(this._styleBtns)) {
      const on = (this._attrs.style || "linear") === key;
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on));
    }
  }

  _setStyle(key) {
    this._wake();
    if (this._ids.style) {
      this._hass.callService("select", "select_option", { entity_id: this._ids.style, option: key })
        .catch((e) => this._toast(this._t.failed(e.message || e)));
    } else {
      this._call("set_colors", { colors: this._cols.map(round), style: key, keep_effect: true }).catch(() => {});
    }
  }

  _updateEffecten() {
    const fx = this._effect;
    const key = `${fx}|${JSON.stringify(this._attrs.effect_settings || {})}|${this._lang}`;
    if (key === this._seenKey) return;
    const changedFx = this._seenFx !== undefined && this._seenFx !== fx;
    this._seenKey = key; this._seenFx = fx;
    const meta = FX[fx];
    for (const [name, tile] of Object.entries(this._tileEls)) {
      const on = name === fx;
      tile.classList.toggle("active", on);
      tile.querySelector(".play ha-icon").setAttribute("icon", on ? "mdi:stop" : "mdi:play");
      tile.setAttribute("aria-pressed", String(on));
      tile.title = on ? this._t.stopFx(this._fxName(name)) : this._t.startFx(this._fxName(name));
    }
    this._sheet.hidden = !meta;
    if (!meta) return;
    requestAnimationFrame(() => this._placeSheet());
    if (changedFx && this._cfg.mode === "all" && fx !== "slow_rotate" && this._tab !== "effecten") this._showTab("effecten");
    this._fxIcon.firstChild.setAttribute("icon", meta.icon);
    this._fxName_.textContent = this._fxName(fx);
    this._fxText.textContent = meta[this._lang][1];
    const conf = (this._attrs.effect_settings || {})[fx] || {};
    const speed = Number.isFinite(conf.speed) ? conf.speed : (meta.speed !== undefined ? meta.speed : 50);
    if (!this._sliding) { this._range.value = speed; this._showSpeed(speed); }
    this._colourBox.hidden = meta.colour === false;
    if (this._drag !== this._ew) this._tint = conf.color || null;
    this._drawTint();
  }

  // ---------------------------------------------------------------- colours
  _drawColours() {
    this._placePins(this._w, this._cols, this._sel, this._drag === this._w);
    [...this._strip.children].forEach((b, i) => {
      const c = this._cols[i];
      const prev = this._cols[Math.max(0, i - 1)], next = this._cols[Math.min(COUNT - 1, i + 1)];
      b.style.background = `linear-gradient(90deg, ${css(prev)} -60%, ${css(c)} 30%, ${css(c)} 70%, ${css(next)} 160%)`;
      b.classList.toggle("sel", i === this._sel);
      b.classList.toggle("dark", !isLight(c));
    });
    if (this._glow) this._drawGlow(this._lamp.on);
    this._drawPalettes();
  }

  _setColour(i, c, phase) {
    this._cols[i] = c;
    this._drawColours();
    this._queueWrite(phase === "end");
  }

  _queueWrite(now) {
    this._pending = true;
    if (now) { clearTimeout(this._wt); this._wt = null; this._write(); return; }
    if (this._wt) { this._dirty = true; return; }
    this._write();
    this._wt = setTimeout(() => { this._wt = null; if (this._dirty) this._write(); }, 500);
  }

  // changing a colour stops a running lamp effect (like the Hue app); slow drift keeps going
  _write() {
    const v = serialize(this._cols);
    this._dirty = false;
    if (v === this._lastWritten && v === this._seenText) { this._pending = false; return; }
    this._lastWritten = v;
    this._call("set_colors", { colors: this._cols.map(round) }).then(() => this._wake()).catch(() => {}).finally(() => { this._pending = false; });
  }

  // ---------------------------------------------------------------- palettes
  _drawPalettes() {
    if (!this._pals) return;
    const t = this._t;
    const current = serialize(this._cols);
    const all = this._items || [];
    let shown = all;
    if (!this._editMode && !this._showAll && all.length > PALETTES_SHOWN + 1) {
      shown = all.slice(0, PALETTES_SHOWN);
      const act = all.slice(PALETTES_SHOWN).find((p) => serialize(p.cols) === current);
      if (act) shown = shown.concat(act);  // the palette that's on stays in view
    }
    const hiddenCount = all.length - shown.length;
    this._moreBtn.hidden = this._editMode || (hiddenCount === 0 && !this._showAll) || all.length <= PALETTES_SHOWN + 1;
    this._moreBtn.textContent = this._showAll ? t.less : t.more(hiddenCount);
    const key = JSON.stringify([shown.map((p) => p.uid), all, !!this._editMode, this._editing, this._lang]);
    if (key === this._palKey) {
      [...this._pals.querySelectorAll(".pal:not(.add)")].forEach((b) => {
        const p = all.find((x) => x.uid === b.dataset.uid);
        const on = !!p && serialize(p.cols) === current && !this._editMode;
        b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on));
      });
      this._drawSaveBtn(current);
      return;
    }
    this._palKey = key;
    this._pals.textContent = "";
    for (const p of shown) {
      const b = el("button", "pal");
      b.title = p.name; b.dataset.uid = p.uid;
      const on = serialize(p.cols) === current && !this._editMode;
      b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on));
      b.classList.toggle("editing", !!this._editMode && this._editing === p.uid);
      const sw = el("span", "sw"); sw.style.background = swatch(p.cols);
      if (p.icon) sw.append(icon(p.icon));
      if (this._editMode) { const bd = el("span", "badge"); bd.append(icon("mdi:pencil")); sw.append(bd); }
      b.append(sw, el("span", "nm", p.name));
      b.addEventListener("click", () => {
        buzz();
        if (this._editMode) { this._editing = p.uid; this._openEditor("edit", p); this._drawPalettes(); return; }
        this._cols = p.cols.map((c) => c.slice());
        this._loaded = p.uid;
        this._lastWritten = serialize(this._cols);
        this._pending = true;
        this._drawColours();
        this._call("apply_palette", { palette: p.name }).then(() => this._wake()).catch(() => {}).finally(() => { this._pending = false; });
      });
      this._pals.append(b);
    }
    if (!this._editMode) {
      const add = el("button", "pal add"); add.title = t.saveCurrent;
      const sw = el("span", "sw"); sw.append(icon("mdi:plus"));
      add.append(sw, el("span", "nm", t.add));
      add.addEventListener("click", () => this._openEditor("new"));
      this._pals.append(add);
    }
    this._drawSaveBtn(current);
    this._editBtn.classList.toggle("on", !!this._editMode);
    this._editBtn.textContent = this._editMode ? t.done : t.edit;
  }

  _drawSaveBtn(current) {
    const loaded = (this._items || []).find((p) => p.uid === this._loaded);
    const changed = loaded && serialize(loaded.cols) !== current;
    this._updBtn.hidden = !changed || this._editMode;
    if (changed) this._updBtn.textContent = this._t.saveInto(loaded.name);
  }

  _closeEditor() { this._editor.hidden = true; this._editor.textContent = ""; }

  _openEditor(kind, p) {
    const t = this._t;
    const ed = this._editor;
    ed.textContent = ""; ed.hidden = false;
    ed.append(el("div", "etitle", kind === "new" ? t.saveNew : t.paletteTitle(p.name)));
    const input = el("input"); input.maxLength = 40; input.placeholder = t.placeholder;
    input.value = p ? p.name : "";
    const btns = el("div", "btns");
    const btn = (text, cls, fn) => { const b = el("button", `act ${cls || ""}`, text); b.addEventListener("click", fn); btns.append(b); return b; };
    if (kind === "new") {
      const save = () => {
        const name = input.value.trim();
        if (!name) { input.focus(); return; }
        this._call("save_palette", { name }).then(() => { this._toast(t.saved(name)); this._loaded = name; }).catch(() => {});
        this._closeEditor();
      };
      input.addEventListener("keydown", (e) => { if (e.key === "Enter") save(); if (e.key === "Escape") this._closeEditor(); });
      btn(t.save, "primary", save);
      btn(t.cancel, "", () => this._closeEditor());
    } else {
      const rename = () => {
        const name = input.value.trim();
        if (name && name !== p.name) this._hass.callService("garland", "rename_palette", { palette: p.name, new_name: name })
          .then(() => { this._toast(t.renamed); if (this._loaded === p.uid) this._loaded = name; this._editing = null; this._closeEditor(); })
          .catch((e) => this._toast(t.failed(e.message || e)));
      };
      input.addEventListener("keydown", (e) => { if (e.key === "Enter") rename(); });
      btn(t.saveName, "primary", rename);
      btn(t.putColours, "", () => this._saveInto(p.uid));
      let armed = false;
      const del = btn(t.del, "", () => {
        if (!armed) {
          armed = true; del.textContent = t.sure; del.classList.add("danger");
          setTimeout(() => { armed = false; del.textContent = t.del; del.classList.remove("danger"); }, 3000);
          return;
        }
        this._hass.callService("garland", "delete_palette", { palette: p.name })
          .then(() => this._toast(t.deleted(p.name)))
          .catch((e) => this._toast(t.failed(e.message || e)));
        this._editing = null; this._closeEditor();
      });
      btn(t.close, "", () => { this._editing = null; this._closeEditor(); this._drawPalettes(); });
    }
    ed.append(input, btns);
    if (kind === "new") setTimeout(() => input.focus(), 50);
  }

  // overwrite a saved palette with the colours on the string now (keeps its icon)
  _saveInto(uid) {
    const p = (this._items || []).find((x) => x.uid === uid);
    if (!p) return;
    this._call("save_palette", { name: p.name }).then(() => { this._toast(this._t.updated(p.name)); this._loaded = p.name; }).catch(() => {});
  }

  // ---------------------------------------------------------------- effect settings
  _duration(sec) {
    const t = this._t;
    if (sec < 90) return `${sec} ${t.sec}`;
    const m = sec / 60;
    if (m < 90) return `${Math.round(m)} ${t.min}`;
    const h = (m / 60).toFixed(1);
    return `${this._lang === "nl" ? h.replace(".", ",") : h} ${t.hours}`;
  }

  _showSpeed(p) {
    this._range.style.setProperty("--p", `${p}%`);
    if (this._effect === "slow_rotate") {
      const s = stepSeconds(p);
      this._val.textContent = this._t.step(this._duration(s), this._duration(s * COUNT));
    } else {
      this._val.textContent = `${Math.round(p)}%`;
    }
  }

  _showFxBri(pct, on) {
    this._fxBri.style.setProperty("--p", `${pct}%`);
    this._fxBriVal.textContent = on ? `${Math.round(pct)}%` : this._t.off;
  }

  // ambilight: the colours you picked glow around the wheel, brighter when the string is brighter
  _drawGlow(on) {
    const cols = this._cols || fit(this._attrs.hs_colors);
    const k = JSON.stringify([serialize(cols), on, this._lastPct]);
    if (k === this._glowKey) return;
    this._glowKey = k;
    // the glow is 170% of the wheel, so a pin at p% sits at (35 + p) / 1.7 %; big soft blobs that blend into each other
    const blobs = cols.map((c) => {
      const a = c[0] * Math.PI / 180, r = Math.max(0.35, c[1] / 100) * 42;
      const x = (35 + 50 + r * Math.cos(a)) / 1.7, y = (35 + 50 + r * Math.sin(a)) / 1.7;
      return `radial-gradient(circle at ${x.toFixed(1)}% ${y.toFixed(1)}%, ${css(c, 0.55)} 0%, ${css(c, 0.3)} 22%, ${css(c, 0)} 52%)`;
    });
    // and a ring of all colours mixed together underneath, so no single colour dominates
    const ring = `conic-gradient(from 90deg, ${cols.map((c) => css(c, 0.28)).join(", ")}, ${css(cols[0], 0.28)})`;
    this._glow.style.background = blobs.join(", ") + ", " + ring;
    const pct = this._lastPct || DEFAULT_BRIGHTNESS;
    this._glow.style.opacity = on ? (0.55 + 0.3 * pct / 100).toFixed(2) : "0.1";
  }

  _drawTint() {
    const t = this._tint;
    if (t) this._lastTint = t;
    this._chipStd.classList.toggle("on", !t);
    this._chipOwn.classList.toggle("on", !!t);
    this._ownDot.style.background = css(t || this._lastTint || [40, 70]);
    this._ew.hidden = !t;
    this._placePins(this._ew, [t || this._lastTint || [40, 0]], 0, this._drag === this._ew);
  }

  _setTint(c, phase) {
    this._tint = c;
    this._drawTint();
    if (phase === "end") this._saveEffect({ tint: c });
    else if (!this._tt) { this._saveEffect({ tint: c }); this._tt = setTimeout(() => { this._tt = null; }, 500); }
  }

  _saveEffect(change) {
    const fx = this._effect;
    if (!FX[fx]) return;
    const data = { effect: fx };
    if ("speed" in change) data.speed = change.speed;
    if ("tint" in change) { data.color = change.tint ? round(change.tint) : "default"; this._tint = change.tint; this._drawTint(); }
    this._call("set_effect", data).catch(() => {});
  }
}

// ---------------------------------------------------------------- visual editor
class GarlandCardEditor extends HTMLElement {
  setConfig(config) { this._config = { ...config }; this._render(); }
  set hass(hass) { this._hass = hass; this._render(); }

  get _t() {
    const l = (this._hass && ((this._hass.locale && this._hass.locale.language) || this._hass.language)) || "en";
    return TEXT[l.startsWith("nl") ? "nl" : "en"];
  }

  _render() {
    if (!this._hass || !this._config) return;
    const ed = this._t.ed;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => ed[s.name] || s.name;
      this._form.addEventListener("value-changed", (ev) => {
        const v = { ...ev.detail.value };
        if (!v.name) delete v.name;
        if (v.mode === "all") delete v.mode;
        if (v.header !== false) delete v.header;
        this._config = { ...this._config, ...v };
        for (const k of ["name", "mode", "header"]) if (!(k in v)) delete this._config[k];
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: this._config }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = [
      { name: "entity", required: true, selector: { entity: { filter: [{ integration: "garland", domain: "light" }, { integration: "zha", domain: "light" }] } } },
      { name: "name", selector: { text: {} } },
      { name: "mode", selector: { select: { mode: "dropdown", options: ["all", "colors", "effects"].map((m) => ({ value: m, label: ed[m] })) } } },
      { name: "header", selector: { boolean: {} } },
    ];
    const c = this._config;
    this._form.data = { entity: c.entity, name: typeof c.name === "string" ? c.name : "", mode: MODES[String(c.mode || "all").toLowerCase()] || "all", header: c.header !== false };
  }
}

if (!customElements.get("garland-card")) {
  customElements.define("garland-card", GarlandCard);
  if (!customElements.get("garland-card-editor")) customElements.define("garland-card-editor", GarlandCardEditor);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "garland-card", name: "Garland", description: "Colour wheel, palettes, effects and brightness for Garland string lights.", preview: true, documentationURL: "https://github.com/cheekoala/ha-garland" });
  console.info(`%c garland-card ${GARLAND_CARD_VERSION} `, "background:#7c4dff;color:#fff;border-radius:4px");
}
