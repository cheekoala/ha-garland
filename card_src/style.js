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