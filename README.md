# Solar Powerflow Card

A modern, animated Home Assistant card for visualising solar, battery, grid and home energy flow, featuring a 3D isometric home scene with live power-flow animation and clean information blocks beneath.

Forked from and built upon the excellent [Sunsynk Power Flow Card](https://github.com/slipx06/sunsynk-power-flow-card) by [@slipx06](https://github.com/slipx06). All original card styles (`compact`, `lite`, `full`) remain available, with a new **`modern`** style added.

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=toadee&repository=modern-power-flow-card&category=plugin)
![GitHub release (latest by date)](https://img.shields.io/github/v/release/toadee/modern-power-flow-card?style=for-the-badge)
[![HACS Custom](https://img.shields.io/badge/HACS-Custom-orange.svg?style=for-the-badge)](https://hacs.xyz/docs/faq/custom_repositories)

---

## ✨ What's new in the Modern style

|                                    |                                                                                                                      |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 🏠 **3D scene**                    | Isometric home with rooftop solar, grid pole, inverter and battery, bundled inside the card (no extra files to copy) |
| ⚡ **Animated flows**              | Particle animation along grid, solar, battery and load paths; speed scales with power                                |
| 🔴 **Grid outage alert**           | Grid line turns red, dashed and pulsing when the grid is disconnected; grid block highlights in red                  |
| 📊 **Info blocks below the scene** | No labels cluttering the artwork; all data lives in a responsive grid of blocks                                      |
| ☀️ **Solar block**                 | Total generation plus per-string (PV1, PV2 …) power, voltage and current                                             |
| 🔋 **Battery block**               | SOC with progress bar, charging/discharging/idle/floating state, and time remaining to shutdown SOC or full charge   |
| 🏡 **Home block**                  | Total house load, unlimited monitored sub-loads, and an automatic "Other / unmeasured" row                           |
| 🔧 **Inverter block**              | Status with colour dot, temperatures, frequency, voltage, timer/priority state, plus any custom inverter sensors     |
| 🔌 **Grid block**                  | Import/export power, connection state, daily buy/sell and tariff                                                     |
| 📱 **Responsive**                  | Blocks reflow based on card width (container queries), from phone to wall panel                                      |
| ♿ **Accessible**                  | Keyboard-navigable, focus outlines, ARIA labels, and respects _reduced motion_                                       |
| 👆 **Interactive**                 | Tap any block or row to open the entity's more-info dialog                                                           |

## Screenshots

_Modern style_

![Modern style](docs/images/modern.png)

_Grid disconnected_

![Grid off](docs/images/modern-grid-off.png)

> The original `compact`, `lite` and `full` styles are unchanged. See the [upstream documentation](https://slipx06.github.io/sunsynk-power-flow-card/index.html) for screenshots and full configuration.

---

## Installation

### HACS (recommended)

1. Open **HACS** → ⋮ (top right) → **Custom repositories**.
2. Add `https://github.com/toadee/modern-power-flow-card` with type **Dashboard**.
3. Search for **Solar Powerflow Card** and click **Download**.
4. Hard-refresh your browser (Ctrl + Shift + R).

> ⚠️ **Already using the original Sunsynk Power Flow Card?** Remove it from HACS first. Both cards register the same element name and cannot be loaded at the same time. Your existing YAML continues to work with this card.

### Manual

1. Download `solar-powerflow-card.js` from the [latest release](https://github.com/toadee/modern-power-flow-card/releases/latest).
2. Copy it to `config/www/solar-powerflow-card/`.
3. **Settings → Dashboards → ⋮ → Resources → Add resource**
   - URL: `/local/solar-powerflow-card/solar-powerflow-card.js?v=1`
   - Type: **JavaScript module**
4. Increment `?v=` each time you update, to avoid browser caching.

---

## Quick start (Modern)

```yaml
type: custom:sunsynk-power-flow-card
cardstyle: modern
show_solar: true
show_battery: true
show_grid: true
decimal_places: 2
battery:
  energy: 15960 # Wh, required for runtime / time-to-full
  shutdown_soc: 20
  soc_end_of_charge: 100
  show_daily: true
solar:
  mppts: 2
  pv1_name: North roof
  pv2_name: West roof
  show_daily: true
load:
  show_daily: true
grid:
  show_daily_buy: true
  show_daily_sell: true
modern:
  title: Energy
  subtitle: Home power flow
  loads:
    - entity: sensor.geyser_power
      name: Geyser
      icon: mdi:water-boiler
    - entity: sensor.pool_pump_power
      name: Pool pump
      icon: mdi:pool
  inverter_stats:
    - entity: sensor.inverter_fault_code
      name: Fault code
      icon: mdi:alert-circle-outline
entities:
  essential_power: sensor.house_total_load
  inverter_status_59: sensor.inverter_overall_state
  grid_connected_status_194: binary_sensor.grid_connected
  grid_ct_power_172: sensor.grid_ct_power
  battery_soc_184: sensor.battery_soc
  battery_power_190: sensor.battery_power
  battery_current_191: sensor.battery_current
  pv1_power_186: sensor.pv1_power
  pv1_voltage_109: sensor.pv1_voltage
  pv1_current_110: sensor.pv1_current
  pv2_power_187: sensor.pv2_power
  pv2_voltage_111: sensor.pv2_voltage
  pv2_current_112: sensor.pv2_current
  day_pv_energy_108: sensor.day_pv_energy
  day_load_energy_84: sensor.day_load_energy
  day_battery_charge_70: sensor.day_battery_charge
  day_battery_discharge_71: sensor.day_battery_discharge
  day_grid_import_76: sensor.day_grid_import
  day_grid_export_77: sensor.day_grid_export
  dc_transformer_temp_90: sensor.inverter_dc_temperature
  radiator_temp_91: sensor.inverter_ac_temperature
  load_frequency_192: sensor.load_frequency
  inverter_voltage_154: sensor.inverter_voltage
```

---

## Modern configuration

### Card options

| Option               | Type    | Default   | Description                                                                                                                  |
| -------------------- | ------- | --------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `cardstyle`          | string  | `lite`    | Set to `modern` for the scene view. Also accepts `compact`, `lite`, `full`                                                   |
| `modern_scene_image` | string  | _bundled_ | Optional URL to override the built-in scene, e.g. `/local/my-scene.png`. Falls back to the bundled image if it fails to load |
| `modern_view`        | boolean | `false`   | Legacy flag, equivalent to `cardstyle: modern`                                                                               |

### `modern:` block

| Option               | Type                       | Default           | Description                                                                                                                            |
| -------------------- | -------------------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `title`              | string                     | `Energy`          | Card heading                                                                                                                           |
| `subtitle`           | string                     | `Home power flow` | Text to the right of the heading                                                                                                       |
| `show_header`        | boolean                    | `true`            | Hide the header entirely with `false`                                                                                                  |
| `show_unmeasured`    | boolean                    | `true`            | Show the "Other / unmeasured" row (total load minus monitored loads)                                                                   |
| `grid_off_colour`    | colour                     | `#ef4444`         | Colour of the grid line and block when the grid is disconnected                                                                        |
| `solar_colour`       | colour                     | `#fbbf24`         | Solar → inverter flow line and Solar block                                                                                             |
| `battery_colour`     | colour                     | `#34d399`         | Inverter ↔ battery flow line, Battery block and SOC gauge (when healthy)                                                               |
| `load_colour`        | colour                     | `#60a5fa`         | Inverter → house flow line and Home block                                                                                              |
| `grid_colour`        | colour                     | `#c084fc`         | Grid flow line and Grid block                                                                                                          |
| `flow_max_power`     | number (W)                 | `6000`            | Power at which flow lines reach full thickness and speed                                                                               |
| `show_scene_soc`     | boolean                    | `true`            | SOC badge above the battery in the scene (the battery's light strip always shows SOC)                                                  |
| `autarky`            | `power` / `energy` / `off` | `power`           | Self-sufficiency figure in the header: live, today's energy, or hidden                                                                 |
| `loads`              | list                       | —                 | Home devices shown in the Home block (see below)                                                                                       |
| `sort_loads`         | boolean                    | `false`           | Sort Home devices by current power, highest first                                                                                      |
| `show_load_share`    | boolean                    | `true`            | Bar under each Home device showing its share of the house load                                                                         |
| `nonessential_loads` | list                       | —                 | Grid-side (non-essential) devices shown in the Grid block. Falls back to `non_essential_load1`–`3` when `grid.show_nonessential` is on |
| `inverter_stats`     | list                       | —                 | Extra inverter sensors shown in the Inverter block (see below)                                                                         |
| `show_generator`     | boolean                    | `false`           | Show a Generator block (`aux_power_166`, `aux_connected_status`, `day_aux_energy`)                                                     |
| `generator_name`     | string                     | `Generator`       | Title of the Generator block (falls back to `load.aux_name`)                                                                           |

### `loads` and `inverter_stats` items

| Key      | Required | Description                                                                           |
| -------- | -------- | ------------------------------------------------------------------------------------- |
| `entity` | ✅       | Entity ID, e.g. `sensor.geyser_power`                                                 |
| `name`   |          | Display name; defaults to the entity's friendly name                                  |
| `icon`   |          | MDI icon; defaults to the entity's icon                                               |
| `energy` |          | `loads` / `nonessential_loads` only: daily energy sensor shown next to the live power |

Home devices can also be added, removed and reordered in the visual editor under **Modern: home devices**.

> If `modern.loads` is not set, the card falls back to the existing `essential_load1`–`essential_load6` entities, using `load.additional_loads`, `load.loadX_name` and `load.loadX_icon`.

### How each block is populated

| Block        | Headline                             | Details                                                                                                                                         | Key settings                                                                                                                                                                                                                                                    |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Solar**    | `pv_total` or the sum of PV strings  | Per-string power / voltage / current, daily yield, forecast remaining (`remaining_solar`)                                                       | `solar.mppts`, `solar.pvX_name`, `solar.show_daily`, `solar.off_threshold`                                                                                                                                                                                      |
| **Battery**  | `battery_soc_184`                    | Power, runtime to shutdown SOC or time to full, daily in/out, temperature, voltage, current, SOH                                                | `battery.energy`, `battery.shutdown_soc`, `battery.shutdown_soc_offgrid`, `battery.soc_end_of_charge`, `battery.invert_flow`, `battery.show_daily`                                                                                                              |
| **Home**     | `essential_power` (total house load) | Monitored loads, unmeasured remainder, daily usage                                                                                              | `modern.loads`, `load.show_daily`, `load.invert_load`                                                                                                                                                                                                           |
| **Inverter** | Status from `inverter_status_59`     | DC/AC/ambient temperature, frequency, voltage, timer, priority load, program SOC, custom stats                                                  | `inverter.model`, `modern.inverter_stats`                                                                                                                                                                                                                       |
| **Grid**     | `grid_ct_power_172`                  | Connection, per-phase power (three-phase), voltage, frequency, daily and monthly buy/sell with cost, tariff, prepaid units, non-essential loads | `month_grid_import`, `month_grid_export`, `day_grid_cost`, `month_grid_cost`, `energy_cost_buy`, `grid_voltage`, `grid_voltage_L2`, `grid_voltage_L3`, `grid_frequency`, `prepaid_units`, `inverter.three_phase`, `grid.show_daily_buy`, `grid.show_daily_sell` |

> 💡 **Tip:** set `essential_power` to a dedicated whole-house load sensor. If it is left as `none`, the card estimates load as `inverter power + grid power − AUX power`.

> 🔋 **Battery runtime** requires `battery.energy` (in Wh), or `battery_rated_capacity` plus `battery_voltage_183`. Without it, the Battery block shows a hint instead of a time estimate.

> 🔴 **Grid outage detection** uses `grid_connected_status_194`. Recognised "off" states include `off`, `0`, `off-grid` and similar.

### Monthly grid usage and cost

Inverter integrations usually only report daily totals. To get monthly figures, create a monthly [utility meter](https://www.home-assistant.io/integrations/utility_meter/) from the daily (or total) import sensor and pick it as `month_grid_import` (and `month_grid_export` if you export):

```yaml
utility_meter:
  grid_import_monthly:
    source: sensor.grid_import_total # a total_increasing energy sensor
    cycle: monthly
```

Cost is shown next to "Bought today" and "Bought this month":

- If `day_grid_cost` / `month_grid_cost` are set (for example the cost sensors the HA Energy dashboard creates), their values are shown as they are.
- Otherwise, if `energy_cost_buy` (tariff) is set, cost is **estimated** as kWh × the current tariff and shown with `≈`. With time-of-use tariffs this is only approximate, so use a real cost sensor if you have one.

The currency is taken from the cost sensor's unit, or from the tariff unit (`R/kWh` → `R 45.20`, `ZAR/kWh` → `45.20 ZAR`). Decimals follow `grid.energy_cost_decimals`.

### Editor in modern style

With `cardstyle: modern`, the visual editor hides settings the modern style does not use (line colours, animation speeds, icons, labels, the second battery, the legacy `essential_load1-6` / `non_essential_load1-3` slots, AUX, and so on). They still work in YAML and for the other card styles. Add Home and non-essential devices under **Modern: home devices**.

---

## Original card styles

`compact`, `lite` and `full` work exactly as in the upstream project, including wide mode, two batteries, AUX and non-essential loads, autarky, and timer programs.

📖 Full reference: [Sunsynk Power Flow Card documentation](https://slipx06.github.io/sunsynk-power-flow-card/index.html)

---

## Development

```bash
npm install --legacy-peer-deps
npm run build      # outputs dist/solar-powerflow-card.js
npm run watch      # rebuild on change (unminified)
```

The scene artwork is in `src/assets/scene-clean.webp` and is inlined into the bundle at build time via `@rollup/plugin-url`.

### Releasing

**Forgejo (primary):** every push is built and type-checked by `.forgejo/workflows/build.yml` (the built file is attached to the run as an artifact).

1. Bump `version` in `package.json`.
2. Commit and push to `main`.
3. Tag and push: `git tag v8.2.1 && git push origin v8.2.1`.
4. `.forgejo/workflows/release.yml` builds the card and publishes a Forgejo release with `solar-powerflow-card.js` attached.

**GitHub / HACS:** HACS only installs from GitHub, so Forgejo push-mirrors this repo to `toadee/modern-power-flow-card`. When the tag arrives on GitHub, `.github/workflows/release.yml` builds and publishes the GitHub release, and HACS shows the update. No manual step is needed.

---

## Credits

- Original card: [slipx06/sunsynk-power-flow-card](https://github.com/slipx06/sunsynk-power-flow-card) and its contributors. If you find the original useful, consider [buying slipx06 a coffee](https://www.buymeacoffee.com/slipx).
- Released under the [MIT License](LICENSE).
