# Garland

**Palettes, effects and slow colour drift for Hue string lights on ZHA.**

![The Garland card](docs/card-desktop.png)

Paired your Philips Hue Festavia string lights with ZHA instead of a Hue bridge? Home Assistant then sees them as an
ordinary light, with one colour at a time. Garland adds what the Hue app has:

- **up to five colours along the string**: linear, scattered or mirrored;
- **the lamp's own effects**: candle, fireplace, sparkle, glisten, opal, prism, underwater, cosmos, sunbeam and enchant,
  each with its own speed and, where the effect supports it, your own colour;
- **slow drift**: your colours slide along the string, from a step every 12 seconds to one every 5 minutes;
- **palettes**: 16 to start with, plus your own, which you can name, edit and delete;
- **one light for scenes**: Garland's own light holds on/off, brightness and the whole look, so a scene needs only that;
- **a card** with on/off, brightness, a colour wheel, gradient style, palettes and effect tiles, in English and Dutch.

Garland talks to the lamp directly over Zigbee, through ZHA. There's no bridge and no cloud.

> Garland is a community project. It is not affiliated with or endorsed by Signify or Philips. Philips Hue and
> Festavia are trademarks of Signify.

<p>
  <img src="docs/card-phone-colours.png" width="260" alt="Colours on a phone">
  <img src="docs/card-phone-effects.png" width="260" alt="Effects on a phone">
</p>

## Requirements

- Home Assistant 2025.2 or newer, with the **ZHA** integration.
- A **Philips Hue Festavia** string light paired with ZHA.

Other Hue gradient lights (lightstrips, Signe) use the same Zigbee commands and may work, but they haven't been tested.

## Installation

### HACS

1. In HACS, open the menu (⋮) → **Custom repositories**.
2. Add `https://github.com/cheekoala/ha-garland` with the category **Integration**.
3. Search for **Garland**, download it, and restart Home Assistant.

### By hand

Copy `custom_components/garland` into the `custom_components` folder of your Home Assistant configuration, then restart.

## Setup

**Settings → Devices & services → Add integration → Garland**, then pick your string light. Add one entry per string light.

These entities are added to the string light's own device page:

| Entity | What it does |
|---|---|
| **Garland** (light) | The string light with its whole look: on/off, brightness, and the look as its effect. Use this one in scenes, dashboards and voice |
| **Effect** (select) | None, Slow drift, or one of the lamp's effects |
| **Palette** (select) | Your saved palettes |
| **Gradient style** (select) | Linear, scattered or mirrored |
| **Effect speed** (number) | Speed of the effect that is running |
| **Colours** (sensor) | The colours as hex codes; the attributes hold everything else (palettes, per-effect settings) |

Garland remembers what the string showed: after a restart, and whenever the light is switched on, it sends it again.

Tip: hide the original string light and give the Garland light the name you use for the tree (and an entity ID like
`light.christmas_tree`). Then that one light is the tree everywhere: dashboards, scenes, automations and voice.

## The card

Garland adds the card to your dashboard resources by itself, and keeps its version up to date after an update. If your
dashboards are in YAML mode, it loads the card another way. Add it to a dashboard with:

```yaml
type: custom:garland-card
entity: light.tree_garland    # Garland's light (or the string light, or any Garland entity of it)
```

Options:

| Option | Default | |
|---|---|---|
| `name` | the light's name | your own title, or `false` to hide the name row |
| `mode` | `all` | `all` (colours and effects), `colors` or `effects` |
| `images` | built-in pictures | your own effect pictures, e.g. `images: {candle: /local/candle.jpg}` |
| `header` | `true` | `false` hides the bar with on/off, brightness and "Surprise me" |

You can also add it from the card picker (search for "Garland") and set it up there without YAML.

- **At the top:** the light's name and what it's doing, an on/off button, a brightness slider that shows your colours,
  and "Surprise me".
- **Colours:** a wheel with your colours glowing around it, five segments, and linear, scattered or mirrored. The wheel
  also works with the keyboard: 1–5 pick a segment, the arrows change it.
- **Palettes:** 16 to start with (six single colours, themes and seasons). The first few show; "Show more" opens the
  rest.
- **Effects:** tap a tile to start it. Its panel has speed, brightness and, where it fits, its own colour. While a lamp
  effect runs, the colour section waits behind a Stop button, so you can't end the effect by accident.
- **Light off?** Picking colours, a palette or an effect turns it on at its last brightness. Where the card has to pick
  a brightness without knowing one, it uses 60%.
- **Out of reach?** The card says so and waits until the light is back.
- In the Home Assistant app, taps give a small vibration.

On a wide card, colours and effects sit side by side. On a narrow card or a phone, a switch at the top moves between
them. The card follows your Home Assistant language: Dutch for Dutch, English for everything else.

## Scenes

Add just the **Garland light** to a scene. It stores on or off, the brightness and the look, and brings all three back.

The look is the light's effect. Its list has:

| Look | Shows |
|---|---|
| a palette, e.g. `Christmas` | that palette, standing still, in the style it was saved with |
| `Christmas · drift` | that palette, slowly drifting along the string |
| `own` / `own_drift` (shown as "Own colours") | the colours as they are now, standing still or drifting |
| a lamp effect, e.g. `candle` | that effect, at the speed and colour you last gave it |

Saved palettes remember their gradient style (linear, scattered or mirrored), so a look brings that back too. The 16
palettes Garland starts with have no style of their own and keep the one you use. Colours that aren't saved as a
palette can't go in a scene: save them as a palette first.

You can also use looks in automations:

```yaml
action: light.turn_on
target:
  entity_id: light.tree_garland
data:
  effect: "Christmas · drift"
  brightness_pct: 60
```

The **Effect**, **Palette** and **Gradient style** selects still work in scenes too, if you'd rather set them
separately.

## Actions

All actions take `entity_id`: the string light, or any of its Garland entities.

| Action | What it does |
|---|---|
| `garland.set_colors` | Show 1 to 9 colours. Stops a running lamp effect, unless `keep_effect: true`. Optional: `style`, `transition` (up to 25.6 s), `brightness` |
| `garland.set_effect` | Start an effect, or `none`. Optional: `speed` (0 to 100), `color` (or `default`), `brightness` |
| `garland.apply_palette` | Show a saved palette. Optional: `keep_effect` |
| `garland.save_palette` | Save colours under a name. Give `colors`, or an `entity_id` to take what that string shows now (with its gradient style). Optional: `icon`, `style` |
| `garland.rename_palette` / `garland.delete_palette` | Manage saved palettes |
| `garland.surprise` | A calm random show: another palette with a quiet effect at a low speed. Optional: `brightness`. Returns what it picked |

Colours can be written as hex codes (`"#ff8800"`), as `[hue, saturation]` pairs (0–360 and 0–100), or as `[r, g, b]`.

```yaml
action: garland.set_colors
data:
  entity_id: light.festavia
  colors: ["#ff0000", "#ffaa00", "#00cc44", "#0066ff", "#aa00ff"]
  style: mirrored
  transition: 5
```

```yaml
action: garland.set_effect
data:
  entity_id: light.festavia
  effect: opal
  speed: 15
  color: "#ffb347"
```

An automation that changes the show every night at midnight, while the string is on:

```yaml
triggers:
  - trigger: time
    at: "00:00:00"
conditions:
  - condition: state
    entity_id: light.festavia
    state: "on"
actions:
  - action: garland.surprise
    data:
      entity_id: light.festavia
      brightness: 60
```

## How colours and effects work together

- **Lamp effects** run inside the lamp, from a single command. While one runs, colour changes are remembered and shown
  once the effect stops.
- **Changing colours** with `garland.set_colors` stops a lamp effect, just like the Hue app. The card locks its colours
  while an effect runs and asks you to stop it first.
- **Slow drift** runs in Home Assistant: 0% is one step every 5 minutes, 100% one step every 12 seconds. Each step fades
  over at most 25.6 seconds and then holds. It stops when the light goes off and starts again when it comes back on.
- **Speed** 0–100% is spread over the middle of the lamp's own speed range (10–90%). The very slowest settings misbehaved
  on a real string, and at the fastest end animations start to break down, so neither end is used. 50% is the lamp's
  usual middle speed.
- **Speed** is remembered per effect, and so is an effect's own colour.
- **Fades** are capped at 25.6 seconds. Longer fades are possible on paper, but they're unreliable on the lamp.

## Good to know

- The card edits five colours, which is what the string shows best. The actions accept up to nine.
- Nothing is sent while the light is off.
- Garland follows the light if you rename its entity ID.
- Not yet verified on real hardware: the mirrored style on the longest strings, and first-generation Festavia firmware.
  Please open an issue if something looks off on yours.

## How it works

Hue gradient lights accept a manufacturer-specific command on Zigbee cluster `0xFC03` (endpoint 11, manufacturer
code 4107). Garland builds those frames (on/off, brightness, fade, effect type and speed, gradient colours and
style) and sends them with ZHA's `zha.issue_zigbee_cluster_command`.

The frame layout follows what [Zigbee2MQTT](https://www.zigbee2mqtt.io/) sends to these lights, and the community's
reverse-engineering of the Hue protocol. Native support in ZHA is being discussed in
[zigpy/zha#756](https://github.com/zigpy/zha/issues/756). If that lands, Garland's card and palettes could build on it.

## Development

- `pip install -r requirements_test.txt` and then `pytest`: runs the tests in a real Home Assistant test harness,
  with a fake ZHA device. The bytes sent to the lamp are checked against known-good frames.
- The card has no build step. The source is in `card_src/`, and `python3 card_src/build.py` writes
  `custom_components/garland/frontend/garland-card.js`.
- The effect pictures are drawn by `card_src/make_effect_images.py`. They're made for this project and covered by the
  same licence.

## Licence

MIT, see [LICENSE](LICENSE).
