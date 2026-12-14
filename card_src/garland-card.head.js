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

