
class GarlandCard extends HTMLElement {
  static getStubConfig(hass) {
    const e = Object.values((hass && hass.entities) || {}).find((x) => x.platform === "garland" && x.translation_key === "colors");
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
    if (this._cfg.header !== false) this._buildHeader(card);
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
    const panes = el("div", "panes"); card.append(panes);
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
    this._pwr.addEventListener("click", () => this._hass.callService("light", "toggle", { entity_id: this._light }).catch((e) => this._toast(t.failed(e.message || e))));
    this._bri = el("div", "bri");
    this._briGrad = el("div", "grad"); this._briFill = el("div", "fill");
    this._briLbl = el("span", "bl"); this._briLbl.append(icon("mdi:brightness-6"), el("span"));
    this._briIn = el("input"); this._briIn.type = "range"; this._briIn.min = 1; this._briIn.max = 100; this._briIn.step = 1;
    this._briIn.setAttribute("aria-label", t.brightness);
    this._briIn.addEventListener("input", () => { this._briSliding = true; this._showBri(Number(this._briIn.value), true); });
    this._briIn.addEventListener("change", () => {
      this._briSliding = false;
      this._hass.callService("light", "turn_on", { entity_id: this._light, brightness_pct: Number(this._briIn.value) })
        .catch((e) => this._toast(t.failed(e.message || e)));
    });
    this._bri.append(this._briGrad, this._briFill, this._briLbl, this._briIn);
    const shuf = el("button", "shuf"); shuf.title = t.surprise; shuf.setAttribute("aria-label", t.surprise); shuf.append(icon("mdi:shuffle-variant"));
    shuf.addEventListener("click", () => this._call("surprise", {}).catch(() => {}));
    hdr.append(this._pwr, this._bri, shuf);
    card.append(hdr);
  }

  _showBri(pct, on) {
    this._bri.classList.toggle("off", !on);
    this._bri.style.setProperty("--b", `${pct}%`);
    this._briLbl.lastChild.textContent = on ? `${Math.round(pct)}%` : (this._lang === "nl" ? "Uit" : "Off");
  }

  _updateHeader() {
    if (!this._pwr) return;
    const st = this._hass.states[this._light];
    const on = !!st && st.state === "on";
    this._pwr.classList.toggle("on", on);
    this._pwr.setAttribute("aria-pressed", String(on));
    const cols = fit(this._attrs.hs_colors);
    this._briGrad.style.background = `linear-gradient(90deg, ${cols.map((c) => css(c)).join(", ")})`;
    if (!this._briSliding) {
      const pct = on && st.attributes.brightness ? Math.max(1, Math.round(st.attributes.brightness / 255 * 100)) : 0;
      if (on) this._briIn.value = pct;
      this._showBri(pct, on);
    }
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
    this._w = this._wheel(false); pane.append(this._w);
    this._strip = el("div", "strip"); pane.append(this._strip);
    for (let i = 0; i < COUNT; i++) {
      const b = el("button", "seg", String(i + 1)); b.title = t.segment(i + 1); b.setAttribute("aria-label", t.pickSegment(i + 1));
      b.addEventListener("click", () => { this._sel = i; this._drawColours(); });
      this._strip.append(b);
    }
    const styles = el("div", "styles"); this._styleBtns = {};
    for (const [key, ic] of STYLES) {
      const b = el("button"); b.append(icon(ic), el("span", null, t.styles[key]));
      b.addEventListener("click", () => this._setStyle(key));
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
      tile.addEventListener("click", () => this._call("set_effect", { effect: this._effect === key ? "none" : key }).catch(() => {}));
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
    this._updateHeader();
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
    this._call("set_colors", { colors: this._cols.map(round) }).catch(() => {}).finally(() => { this._pending = false; });
  }

  // ---------------------------------------------------------------- palettes
  _drawPalettes() {
    if (!this._pals) return;
    const t = this._t;
    const current = serialize(this._cols);
    const key = JSON.stringify([this._items, !!this._editMode, this._editing, this._lang]);
    if (key === this._palKey) {
      [...this._pals.querySelectorAll(".pal:not(.add)")].forEach((b, i) => {
        const p = this._items[i];
        const on = !!p && serialize(p.cols) === current && !this._editMode;
        b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on));
      });
      this._drawSaveBtn(current);
      return;
    }
    this._palKey = key;
    this._pals.textContent = "";
    for (const p of this._items || []) {
      const b = el("button", "pal");
      b.title = p.name;
      const on = serialize(p.cols) === current && !this._editMode;
      b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on));
      b.classList.toggle("editing", !!this._editMode && this._editing === p.uid);
      const sw = el("span", "sw"); sw.style.background = swatch(p.cols);
      if (p.icon) sw.append(icon(p.icon));
      if (this._editMode) { const bd = el("span", "badge"); bd.append(icon("mdi:pencil")); sw.append(bd); }
      b.append(sw, el("span", "nm", p.name));
      b.addEventListener("click", () => {
        if (this._editMode) { this._editing = p.uid; this._openEditor("edit", p); this._drawPalettes(); return; }
        this._cols = p.cols.map((c) => c.slice());
        this._loaded = p.uid;
        this._lastWritten = serialize(this._cols);
        this._pending = true;
        this._drawColours();
        this._call("apply_palette", { palette: p.name }).catch(() => {}).finally(() => { this._pending = false; });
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

if (!customElements.get("garland-card")) {
  customElements.define("garland-card", GarlandCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "garland-card", name: "Garland", description: "Hue-style colour wheel, palettes and effects for Garland string lights.", preview: false });
  console.info(`%c garland-card ${GARLAND_CARD_VERSION} `, "background:#7c4dff;color:#fff;border-radius:4px");
}
