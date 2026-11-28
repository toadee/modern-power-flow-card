import { html, svg, nothing, TemplateResult } from 'lit';
import type { CustomEntity } from '../inverters/dto/custom-entity';
import type {
	DataDto,
	ModernResolvedItem,
	sunsynkPowerFlowCardConfig,
} from '../types';
import { validGridDisconnected } from '../const';
import { localize } from '../localize/localize';
import bundledScene from '../assets/scene-clean.webp';
import { styleMap } from 'lit/directives/style-map.js';

// Artwork: clean 1536x1024 scene with NO baked-in labels or glowing paths.
type Tone = 'solar' | 'battery' | 'load' | 'inverter' | 'grid' | 'generator';
type Row = {
	label: string;
	value: string | null;
	entity?: string;
	icon?: string;
	share?: number;
	sub?: string;
	/** Tooltip for the sub value (defaults to "Today") */
	subTitle?: string;
};

const PV_POWER_KEYS = [
	'pv1_power_186',
	'pv2_power_187',
	'pv3_power_188',
	'pv4_power_189',
	'pv5_power',
	'pv6_power',
];
// Default palette: one distinct colour per flow (solar→inverter, inverter↔battery, inverter→house, grid)
const C = {
	solar: '#fbbf24',
	battery: '#34d399',
	load: '#60a5fa',
	grid: '#c084fc',
	inverter: '#9fb3c8',
	amber: '#fbbf24',
	teal: '#83d8c6',
	red: '#ef4444',
};

// Battery front face in the 1536x1024 artwork: the vertical LED strip becomes a live SOC gauge
const GAUGE = { x: 1263, y: 626, w: 8, h: 150 };

export function modernCard(
	config: sunsynkPowerFlowCardConfig,
	data: DataDto,
): TemplateResult {
	const m = config.modern ?? {};
	const d = data as unknown as Record<string, unknown>;
	const ents = config.entities as unknown as Record<string, unknown>;
	const extra = (data.modernExtra ?? {}) as Record<
		string,
		CustomEntity | undefined
	>;
	const dp = config.decimal_places ?? 2;
	const dpe = config.decimal_places_energy ?? 1;

	// ---------- helpers ----------
	const num = (v: unknown): number | null => {
		if (v === null || v === undefined || v === '') return null;
		const n = Number(v);
		return Number.isFinite(n) ? n : null;
	};
	const power = (w: unknown): string => {
		const n = num(w);
		if (n === null) return '—';
		const a = Math.abs(n);
		return a >= 1000 ? `${(a / 1000).toFixed(dp)} kW` : `${Math.round(a)} W`;
	};
	const fmt = (e: CustomEntity | undefined, decimals = 1): string | null => {
		if (!e?.notEmpty?.() || e.state === 'unavailable') return null;
		const n = num(e.state);
		return n === null
			? String(e.state)
			: `${n.toFixed(decimals)} ${e.getUOM?.() ?? ''}`.trim();
	};
	const cap = (s: unknown) => {
		const t = String(s ?? '');
		return t ? t[0].toUpperCase() + t.slice(1) : t;
	};
	const threshold = (v: unknown) => Math.max(0, num(v) ?? 0);
	const active = (v: number | null, limit: unknown) =>
		v !== null && Math.abs(v) > threshold(limit);
	const configured = (key: string) => {
		const v = ents[key];
		return typeof v === 'string' && v.includes('.') && v !== 'none';
	};
	const entityOf = (key: string) =>
		configured(key) ? (ents[key] as string) : undefined;
	const moreInfo = (ev: Event, entityId?: string) => {
		if (!entityId) return;
		(ev.currentTarget as HTMLElement).dispatchEvent(
			new CustomEvent('hass-more-info', {
				detail: { entityId },
				bubbles: true,
				composed: true,
			}),
		);
	};
	// Colours come from the editor as [r,g,b] or from YAML as any CSS colour string
	const toCss = (c: unknown): string | undefined =>
		Array.isArray(c) && c.length === 3
			? `rgb(${c.map((n) => Number(n) || 0).join(',')})`
			: typeof c === 'string' &&
				  /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]+)$/i.test(c.trim())
				? c.trim()
				: undefined;
	const col = {
		solar: toCss(m.solar_colour) ?? C.solar,
		battery: toCss(m.battery_colour) ?? C.battery,
		load: toCss(m.load_colour) ?? C.load,
		grid: toCss(m.grid_colour) ?? C.grid,
		off: toCss(m.grid_off_colour) ?? C.red,
	};

	// ---------- solar ----------
	const solar = num(data.totalPV);
	const solarOn = active(solar, config.solar?.off_threshold);
	const solarCfg = (config.solar ?? {}) as unknown as Record<string, unknown>;
	const mppts = Math.min(Math.max(Number(config.solar?.mppts) || 2, 1), 6);
	const strings = Array.from({ length: mppts }, (_, idx) => {
		const i = idx + 1;
		return {
			name: (solarCfg[`pv${i}_name`] as string) || `PV${i}`,
			watts: power(d[`pv${i}PowerWatts`]),
			volts: fmt(d[`statePV${i}Voltage`] as CustomEntity, 1) ?? '—',
			amps: fmt(d[`statePV${i}Current`] as CustomEntity, 1) ?? '—',
			entity: entityOf(PV_POWER_KEYS[idx]),
		};
	});

	// ---------- battery ----------
	const battW = num(data.batteryPower);
	const battFlow =
		battW === null ? null : battW * (config.battery?.invert_flow ? -1 : 1); // >0 = discharging
	const battOn = active(battFlow, config.battery?.off_threshold);
	const floating = Boolean(data.isFloating);
	const discharging = battOn && !floating && (battFlow ?? 0) > 0;
	const charging = battOn && !floating && (battFlow ?? 0) < 0;
	const soc = data.stateBatterySoc?.toNum(
		config.battery?.soc_decimal_places ?? 0,
	);
	const socValid =
		Boolean(data.stateBatterySoc?.notEmpty()) && Number.isFinite(soc);
	const level = socValid
		? Math.min(100, Math.max(0, Math.round(soc / 10) * 10))
		: null;
	const battIcon =
		level === null
			? 'mdi:battery-unknown'
			: charging
				? level === 0
					? 'mdi:battery-charging-outline'
					: `mdi:battery-charging-${level}`
				: level === 100
					? 'mdi:battery'
					: level === 0
						? 'mdi:battery-outline'
						: `mdi:battery-${level}`;
	const battState = floating
		? 'Floating'
		: discharging
			? localize('common.discharging')
			: charging
				? localize('common.charging')
				: localize('common.idle');
	const hasEnergy = Boolean(num(data.batteryEnergy));
	const battRows: Row[] = [
		{
			label: 'Power',
			value: power(battW),
			entity: entityOf('battery_power_190'),
		},
		discharging && hasEnergy
			? {
					label: `Runtime to ${data.batteryCapacity}%`,
					value: `${data.batteryDuration} · ≈${data.formattedResultTime}`,
				}
			: charging && hasEnergy
				? {
						label: `Charged to ${data.batteryCapacity}% in`,
						value: `${data.batteryDuration} · ≈${data.formattedResultTime}`,
					}
				: { label: '', value: null },
		!hasEnergy && battOn
			? { label: 'Runtime', value: 'Set battery.energy' }
			: { label: '', value: null },
		config.battery?.show_daily
			? {
					label: 'Today in / out',
					value: `${fmt(data.stateDayBatteryCharge, dpe) ?? '—'} / ${fmt(data.stateDayBatteryDischarge, dpe) ?? '—'}`,
				}
			: { label: '', value: null },
		// Battery details: each row only appears when its entity is configured
		{
			label: 'Temperature',
			value: configured('battery_temp_182') ? fmt(data.stateBatteryTemp) : null,
			entity: entityOf('battery_temp_182'),
			icon: 'mdi:thermometer',
		},
		{
			label: 'Voltage',
			value: configured('battery_voltage_183')
				? fmt(extra.battery_voltage_183, 1)
				: null,
			entity: entityOf('battery_voltage_183'),
			icon: 'mdi:flash-triangle-outline',
		},
		{
			label: 'Current',
			value: configured('battery_current_191')
				? fmt(data.stateBatteryCurrent, 1)
				: null,
			entity: entityOf('battery_current_191'),
			icon: 'mdi:current-dc',
		},
		{
			label: 'Health (SOH)',
			value: configured('battery_soh') ? fmt(data.stateBatterySOH, 0) : null,
			entity: entityOf('battery_soh'),
			icon: 'mdi:heart-pulse',
		},
	];

	// ---------- home load ----------
	const load = num(data.essentialPower);
	const loadOn = active(load, config.load?.off_threshold);
	const watts = (l: ModernResolvedItem) => Math.abs(l.state.toPower() || 0);
	const loadsRaw = (data.modernLoads ?? []) as ModernResolvedItem[];
	const loads = m.sort_loads
		? [...loadsRaw].sort((a, b) => watts(b) - watts(a))
		: loadsRaw;
	const measured = loads.reduce((sum, l) => sum + watts(l), 0);
	const unmeasured =
		load === null ? null : Math.max(0, Math.abs(load) - measured);
	// Share of house load; falls back to the sum of devices if the house total is missing or lower
	const shareBase = Math.max(Math.abs(load ?? 0), measured);
	const share = (w: number | null) =>
		(m.show_load_share ?? true) && shareBase > 0
			? Math.min(1, Math.abs(w ?? 0) / shareBase)
			: undefined;
	const loadRows: Row[] = [
		...loads.map((l) => ({
			label: l.name,
			value: power(l.state.toPower()),
			entity: l.entityId,
			icon: l.icon,
			share: share(watts(l)),
			sub: fmt(l.energy, dpe) ?? undefined,
		})),
		loads.length && (m.show_unmeasured ?? true)
			? {
					label: 'Other / unmeasured',
					value: power(unmeasured),
					icon: 'mdi:help-circle-outline',
					share: share(unmeasured),
				}
			: { label: '', value: null },
		config.load?.show_daily
			? {
					label: 'Today',
					value: fmt(data.stateDayLoadEnergy, dpe),
					entity: entityOf('day_load_energy_84'),
				}
			: { label: '', value: null },
	];

	// ---------- inverter ----------
	const invRows: Row[] = [
		{
			label: 'DC temp',
			value: fmt(data.stateDCTransformerTemp),
			entity: entityOf('dc_transformer_temp_90'),
			icon: 'mdi:thermometer',
		},
		{
			label: 'AC temp',
			value: fmt(data.stateRadiatorTemp),
			entity: entityOf('radiator_temp_91'),
			icon: 'mdi:thermometer',
		},
		{
			label: 'Ambient',
			value: fmt(data.stateEnvironmentTemp),
			entity: entityOf('environment_temp'),
			icon: 'mdi:home-thermometer',
		},
		{
			label: 'Frequency',
			value: configured('load_frequency_192')
				? `${data.loadFrequency} Hz`
				: null,
			entity: entityOf('load_frequency_192'),
			icon: 'mdi:sine-wave',
		},
		{
			label: 'Output voltage',
			value: configured('inverter_voltage_154')
				? `${data.inverterVoltage} V`
				: null,
			entity: entityOf('inverter_voltage_154'),
			icon: 'mdi:flash-triangle-outline',
		},
		{
			label: 'System timer',
			value: configured('use_timer_248') ? cap(data.enableTimer) : null,
			entity: entityOf('use_timer_248'),
			icon: 'mdi:timer-outline',
		},
		{
			label: 'Priority load',
			value: configured('priority_load_243') ? cap(data.priorityLoad) : null,
			entity: entityOf('priority_load_243'),
			icon: 'mdi:priority-high',
		},
		{
			label: 'Program SOC',
			value: data.inverterProg?.show ? `${data.inverterProg.capacity}%` : null,
			icon: 'mdi:calendar-clock',
		},
		...((data.modernInverterStats ?? []) as ModernResolvedItem[]).map((s) => ({
			label: s.name,
			value: fmt(s.state) ?? '—',
			entity: s.entityId,
			icon: s.icon,
		})),
	];
	const invStatus = String(data.inverterStateMsg || 'Unknown');
	const invDot = String(data.inverterStateColour || 'transparent');

	// ---------- grid ----------
	const grid = num(data.totalGridPower);
	const gridOff = validGridDisconnected.includes(
		String(data.gridStatus ?? '').toLowerCase(),
	);
	const gridOn = !gridOff && active(grid, config.grid?.off_threshold);
	const gridState = gridOff
		? 'Off-grid'
		: !gridOn
			? localize('common.idle')
			: (grid ?? 0) > 0
				? 'Importing'
				: 'Exporting';
	const gridOffColour = col.off;
	const costUnit = String(
		data.stateEnergyCostBuy?.attributes?.unit_of_measurement ?? '',
	);
	const threePhase = Boolean(config.inverter?.three_phase);
	const volts = (key: string) => (configured(key) ? fmt(extra[key], 0) : null);
	const nonEss = (data.modernNonessentialLoads ?? []) as ModernResolvedItem[];
	const nonEssPower = num(data.nonessentialPower);
	const showNonEss =
		nonEss.length > 0 || Boolean(config.grid?.show_nonessential);
	// ---------- grid usage & cost ----------
	const costDp =
		config.grid?.energy_cost_decimals === 0
			? 0
			: Number(config.grid?.energy_cost_decimals) || 2;
	const kwh = (e: CustomEntity | undefined): number | null => {
		if (!e?.notEmpty?.() || e.state === 'unavailable') return null;
		const n = num(e.state);
		if (n === null) return null;
		const u = String(e.getUOM?.() ?? 'kWh').toLowerCase();
		return u === 'wh' ? n / 1000 : u === 'mwh' ? n * 1000 : n;
	};
	const tariff = configured('energy_cost_buy')
		? num(data.stateEnergyCostBuy?.state)
		: null;
	// "ZAR/kWh" → "ZAR"; "R/kWh" → "R"
	const tariffCurrency = costUnit.replace(/\s*\/\s*k?wh$/i, '').trim();
	const money = (n: number, currency: string) => {
		const v = n.toFixed(costDp);
		if (!currency) return v;
		// Symbols and one-letter currencies (R, $, €) go in front, codes (ZAR) after
		return currency.length <= 1 || !/^[a-z]+$/i.test(currency)
			? `${currency} ${v}`
			: `${v} ${currency}`;
	};
	const cost = (
		key: 'day_grid_cost' | 'month_grid_cost',
		energy: CustomEntity | undefined,
	): string | null => {
		if (configured(key)) {
			const e = extra[key];
			const n = num(e?.state);
			if (n === null) return null;
			return money(n, String(e?.getUOM?.() ?? '') || tariffCurrency);
		}
		const used = kwh(energy);
		return used !== null && tariff !== null
			? `≈ ${money(used * tariff, tariffCurrency)}`
			: null;
	};
	const costToday = cost('day_grid_cost', data.stateDayGridImport);
	const costMonth = cost('month_grid_cost', extra.month_grid_import);
	const costTitle = (when: string) => {
		const key = when === 'today' ? 'day_grid_cost' : 'month_grid_cost';
		return configured(key)
			? `Cost ${when}`
			: `Estimated cost ${when} (energy × current tariff)`;
	};
	const gridRows: Row[] = [
		{
			label: 'Connection',
			value: gridOff ? 'Disconnected' : 'Connected',
			entity: entityOf('grid_connected_status_194'),
			icon: gridOff ? 'mdi:transmission-tower-off' : 'mdi:transmission-tower',
		},
		// Per-phase power on three-phase systems
		...(threePhase
			? [
					{
						label: 'L1',
						value: power(data.gridPower),
						entity: entityOf('grid_ct_power_172'),
						icon: 'mdi:sine-wave',
					},
					{
						label: 'L2',
						value: configured('grid_ct_power_L2')
							? power(data.gridPowerL2)
							: null,
						entity: entityOf('grid_ct_power_L2'),
						icon: 'mdi:sine-wave',
					},
					{
						label: 'L3',
						value: configured('grid_ct_power_L3')
							? power(data.gridPowerL3)
							: null,
						entity: entityOf('grid_ct_power_L3'),
						icon: 'mdi:sine-wave',
					},
				]
			: []),
		// Voltage: one row, or "230 / 231 / 229 V" across phases
		threePhase &&
		(configured('grid_voltage_L2') || configured('grid_voltage_L3'))
			? {
					label: 'Voltage L1 / L2 / L3',
					icon: 'mdi:flash-triangle-outline',
					entity: entityOf('grid_voltage'),
					value: `${[
						volts('grid_voltage'),
						volts('grid_voltage_L2'),
						volts('grid_voltage_L3'),
					]
						.map((v) => (v ?? '—').replace(/\s*V$/, ''))
						.join(' / ')} V`,
				}
			: {
					label: 'Voltage',
					value: volts('grid_voltage'),
					entity: entityOf('grid_voltage'),
					icon: 'mdi:flash-triangle-outline',
				},
		{
			label: 'Frequency',
			value: configured('grid_frequency') ? fmt(extra.grid_frequency, 2) : null,
			entity: entityOf('grid_frequency'),
			icon: 'mdi:sine-wave',
		},
		// Usage and cost: today, then this month. Cost comes from a cost sensor when set,
		// otherwise it is estimated from the imported kWh × the current buy tariff (shown with ≈).
		config.grid?.show_daily_buy
			? {
					label: 'Bought today',
					value: fmt(data.stateDayGridImport, dpe),
					entity: entityOf('day_grid_import_76'),
					icon: 'mdi:transmission-tower-import',
					sub: costToday ?? undefined,
					subTitle: costTitle('today'),
				}
			: {
					label: 'Cost today',
					value: configured('day_grid_cost') ? costToday : null,
					entity: entityOf('day_grid_cost'),
					icon: 'mdi:cash',
				},
		config.grid?.show_daily_sell
			? {
					label: 'Sold today',
					value: fmt(data.stateDayGridExport, dpe),
					entity: entityOf('day_grid_export_77'),
					icon: 'mdi:transmission-tower-export',
				}
			: { label: '', value: null },
		configured('month_grid_import')
			? {
					label: 'Bought this month',
					value: fmt(extra.month_grid_import, dpe),
					entity: entityOf('month_grid_import'),
					icon: 'mdi:calendar-month',
					sub: costMonth ?? undefined,
					subTitle: costTitle('this month'),
				}
			: {
					label: 'Cost this month',
					value: configured('month_grid_cost') ? costMonth : null,
					entity: entityOf('month_grid_cost'),
					icon: 'mdi:cash-multiple',
				},
		{
			label: 'Sold this month',
			value: configured('month_grid_export')
				? fmt(extra.month_grid_export, dpe)
				: null,
			entity: entityOf('month_grid_export'),
			icon: 'mdi:calendar-month-outline',
		},
		configured('energy_cost_buy')
			? {
					label: 'Tariff',
					value: `${data.energyCost} ${costUnit}`.trim(),
					entity: entityOf('energy_cost_buy'),
					icon: 'mdi:currency-usd',
				}
			: { label: '', value: null },
		{
			label: 'Prepaid units',
			value: configured('prepaid_units')
				? fmt(data.statePrepaidUnits, 1)
				: null,
			entity: entityOf('prepaid_units'),
			icon: 'mdi:counter',
		},
		// Non-essential (grid-side) loads
		showNonEss
			? {
					label: String(config.grid?.nonessential_name || 'Non-essential'),
					value: power(nonEssPower),
					entity: entityOf('nonessential_power'),
					icon: String(
						config.grid?.nonessential_icon || 'mdi:power-plug-outline',
					),
				}
			: { label: '', value: null },
		...nonEss.map((l) => ({
			label: `· ${l.name}`,
			value: power(l.state.toPower()),
			entity: l.entityId,
			icon: l.icon,
			sub: fmt(l.energy, dpe) ?? undefined,
		})),
	];

	// ---------- self-sufficiency (header) ----------
	const autarkyMode = ['power', 'energy', 'off'].includes(String(m.autarky))
		? String(m.autarky)
		: 'power';
	const autarky =
		autarkyMode === 'off'
			? null
			: num(autarkyMode === 'energy' ? data.autarkyEnergy : data.autarkyPower);

	// ---------- generator (optional block) ----------
	const genW = num(data.auxPower);
	const genOn = active(genW, 0);
	const genName = String(
		m.generator_name || config.load?.aux_name || 'Generator',
	);
	const genConnected =
		!configured('aux_connected_status') ||
		!validGridDisconnected.includes(
			String(extra.aux_connected_status?.state ?? '').toLowerCase(),
		);
	const genRows: Row[] = [
		{
			label: 'Status',
			value: configured('aux_connected_status')
				? genConnected
					? 'Connected'
					: 'Disconnected'
				: null,
			entity: entityOf('aux_connected_status'),
			icon: 'mdi:connection',
		},
		{
			label: 'Today',
			value: configured('day_aux_energy')
				? fmt(data.stateDayAuxEnergy, dpe)
				: null,
			entity: entityOf('day_aux_energy'),
			icon: 'mdi:calendar-today',
		},
	];

	// ---------- templates ----------
	const rows = (items: Row[]) => {
		const visible = items.filter((r) => r.value !== null);
		return visible.length
			? html`<ul class="rows">
					${visible.map(
						(r) =>
							html` <li>
								<button
									class="row"
									?disabled=${!r.entity}
									@click=${(e: Event) => moreInfo(e, r.entity)}
								>
									${r.icon ? html`<ha-icon .icon=${r.icon}></ha-icon>` : nothing}
									<span class="lbl">${r.label}</span>
									${r.sub ? html`<span class="sub" title=${r.subTitle ?? 'Today'}>${r.sub}</span>` : nothing}
									<strong>${r.value}</strong>
								</button>
								${
									r.share !== undefined
										? html`<div
												class="share ${r.icon ? 'indent' : ''}"
												aria-hidden="true"
											>
												<span
													style="width:${(r.share * 100).toFixed(1)}%"
												></span>
											</div>`
										: nothing
								}
							</li>`,
					)}
				</ul>`
			: nothing;
	};

	const tile = (
		tone: Tone,
		title: string,
		icon: string,
		value: string,
		status: string,
		entity: string | undefined,
		body: unknown,
		extraClass = '',
		statusDot?: string,
	) =>
		html` <section class="tile ${tone} ${extraClass}">
			<button
				class="head"
				?disabled=${!entity}
				@click=${(e: Event) => moreInfo(e, entity)}
				aria-label="${title}: ${value}, ${status}"
			>
				<ha-icon .icon=${icon}></ha-icon>
				<span class="title">${title}</span>
				<span class="pill"
					>${statusDot ? html`<i class="dot" style="background:${statusDot}"></i>` : nothing}${status}</span
				>
			</button>
			<div class="value">${value}</div>
			${body}
		</section>`;

	// Radiating flow lines: dashes stream along the path; thicker and faster as power rises.
	// Intensity is quantised into steps so small power changes don't restart the CSS animation.
	const maxPower =
		num(m.flow_max_power) && Number(m.flow_max_power) > 0
			? Number(m.flow_max_power)
			: 6000;
	const flow = (
		id: string,
		path: string,
		value: number | null,
		on: boolean,
		reverse: boolean,
		colour: string,
		broken = false,
	) => {
		if (broken) {
			return svg`<path id=${id} class="broken" d=${path} fill="none" stroke=${colour} stroke-linecap="round"
                stroke-width="7" stroke-dasharray="14 12"/>`;
		}
		const k = Math.round(Math.min(Math.abs(value ?? 0) / maxPower, 1) * 8) / 8; // 0 … 1 in 1/8 steps
		const w = 6 + k * 14; // 6 … 20 viewBox units
		const dash = Math.round(w * 1.4); // dash period is fixed at 50 (see @keyframes mpf-flow)
		const dur = (2.4 - k * 1.9).toFixed(2); // 2.4 s … 0.5 s per two periods
		const anim = `animation-duration:${dur}s${reverse ? ';animation-direction:reverse' : ''}`;
		return svg`<g id=${id} class="flow">
            <path class="track" d=${path} stroke=${colour} stroke-width=${on ? w : 5}/>
            ${
							on
								? svg`
                <path class="glow" d=${path} stroke=${colour} stroke-width=${w * 2.4}
                    stroke-dasharray="${dash} ${50 - dash}" style=${anim}/>
                <path class="dash" d=${path} stroke=${colour} stroke-width=${w}
                    stroke-dasharray="${dash} ${50 - dash}" style=${anim}/>
                <path class="core" d=${path} stroke-width=${Math.max(2, w * 0.35)}
                    stroke-dasharray="${dash} ${50 - dash}" style=${anim}/>`
								: nothing
						}
        </g>`;
	};

	// ---------- battery SOC gauge (replaces the static LED strip on the battery artwork) ----------
	const socPct = socValid ? Math.min(100, Math.max(0, soc)) : null;
	const lowSoc = Math.max(20, (num(config.battery?.shutdown_soc) ?? 0) + 5);
	const socColour =
		socPct === null
			? '#64748b'
			: socPct <= lowSoc
				? col.off
				: socPct <= 50
					? C.amber
					: col.battery;
	const fillH = socPct === null ? 0 : (GAUGE.h * socPct) / 100;
	const fillY = GAUGE.y + GAUGE.h - fillH;
	const gauge = config.show_battery
		? svg`
        <g class="soc-gauge">
            <defs>
                <linearGradient id="mpf-face" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stop-color="#b3b3bc"/><stop offset="1" stop-color="#abacb5"/>
                </linearGradient>
                <clipPath id="mpf-soc-clip"><rect x=${GAUGE.x} y=${fillY} width=${GAUGE.w} height=${fillH} rx="4"/></clipPath>
            </defs>
            <rect x="1259" y="634" width="16" height="66" fill="url(#mpf-face)"/>
            <rect x=${GAUGE.x - 1.5} y=${GAUGE.y - 1.5} width=${GAUGE.w + 3} height=${GAUGE.h + 3} rx="5.5"
                fill="#0b1622" fill-opacity="0.55"/>
            <rect class="soc-fill" x=${GAUGE.x} y=${fillY} width=${GAUGE.w} height=${fillH} rx="4" fill=${socColour}
                style=${`filter:drop-shadow(0 0 6px ${socColour})`}/>
            ${
							(charging || discharging) && fillH > 6
								? svg`
                <rect class="soc-pulse" x=${GAUGE.x} width=${GAUGE.w} height="18" fill="#fff" fill-opacity="0.75"
                    clip-path="url(#mpf-soc-clip)">
                    <animate attributeName="y" dur="1.6s" repeatCount="indefinite"
                        values=${charging ? `${GAUGE.y + GAUGE.h};${fillY - 18}` : `${fillY - 18};${GAUGE.y + GAUGE.h}`}/>
                </rect>`
								: nothing
						}
            ${
							socPct !== null && (m.show_scene_soc ?? true)
								? svg`
                <g class="soc-badge">
                    <rect x="1178" y="500" width="124" height="52" rx="26" fill="#071625" fill-opacity="0.82"
                        stroke=${socColour} stroke-opacity="0.6" stroke-width="2"/>
                    <text x="1240" y="537" text-anchor="middle" fill=${socColour}>${Math.round(socPct)}%</text>
                </g>`
								: nothing
						}
        </g>`
		: nothing;

	// ---------- layout (configurable via modern.*) ----------
	// Only accept simple CSS lengths, so YAML can't inject arbitrary CSS
	const cssLen = (v: unknown, fallback: string): string => {
		if (typeof v === 'number' && v > 0) return `${v}px`;
		if (typeof v === 'string' && /^\d+(\.\d+)?(px|rem|em|vw|%)$/.test(v.trim()))
			return v.trim();
		return fallback;
	};
	const layout = ['auto', 'stacked', 'side'].includes(String(m.layout))
		? String(m.layout)
		: 'auto';
	const position = m.scene_position === 'right' ? 'right' : 'left';
	const cardVars = styleMap({
		'--mpf-scene-w': cssLen(m.scene_width, '480px'),
		'--mpf-tile-min': cssLen(m.tile_min_width, '210px'),
	});

	// Optional override; falls back to the artwork bundled in the JS file
	const image = config.modern_scene_image || bundledScene;
	const onImgError = (e: Event) => {
		const img = e.currentTarget as HTMLImageElement;
		if (img.dataset.fallback) return; // prevent loops
		img.dataset.fallback = '1';
		img.src = bundledScene;
	};

	return html` <style>
			.mpf {
				--bg1: #071625;
				--bg2: #073745;
				--fg: #dfebf1;
				--muted: #a9c2d0;
				--line: #83d8c62e;
				container-type: inline-size;
				overflow: hidden;
				border: 1px solid var(--line);
				border-radius: 24px;
				background: linear-gradient(130deg, var(--bg1), var(--bg2));
				color: var(--fg);
			}
			.mpf header {
				padding: 18px 22px 12px;
				display: flex;
				flex-wrap: wrap;
				align-items: center;
				gap: 6px 12px;
			}
			.mpf h2 {
				font-size: 22px;
				margin: 0;
				color: ${C.teal};
				font-weight: 600;
			}
			.mpf .subtitle {
				font-size: 12px;
				color: var(--muted);
				flex: 1;
			}
			.mpf .autarky {
				display: inline-flex;
				align-items: center;
				gap: 6px;
				padding: 4px 10px;
				border-radius: 999px;
				font-size: 14px;
				font-weight: 600;
				color: ${col.battery};
				background: color-mix(in srgb, ${col.battery} 14%, transparent);
				white-space: nowrap;
			}
			.mpf .autarky ha-icon {
				--mdc-icon-size: 16px;
			}
			.mpf .autarky small {
				font-size: 11px;
				font-weight: 400;
				color: var(--muted);
			}

			/* ----- layout: scene + tiles ----- */
			.mpf .body {
				display: flex;
				flex-wrap: wrap;
				align-items: flex-start;
				justify-content: center;
				gap: 16px;
				padding: 0 16px 18px;
			}
			.mpf .body.right {
				flex-direction: row-reverse;
			}
			.mpf .body.side {
				flex-wrap: nowrap;
			}
			.mpf .body.stacked {
				flex-direction: column;
				align-items: center;
			}
			.mpf .scene {
				position: relative;
				aspect-ratio: 3/2;
				flex: 0 1 var(--mpf-scene-w);
				width: var(--mpf-scene-w);
				max-width: 100%;
				min-width: 0;
				border-radius: 16px;
				overflow: hidden;
			}
			.mpf .body.stacked .scene {
				flex: none;
			}
			.mpf .tiles {
				flex: 1 1 calc(var(--mpf-tile-min) * 2 + 12px);
				min-width: 0;
				display: grid;
				gap: 12px;
				grid-template-columns: repeat(
					auto-fit,
					minmax(min(100%, var(--mpf-tile-min)), 1fr)
				);
			}
			.mpf .body.stacked .tiles {
				flex: none;
				width: 100%;
			}

			.mpf .art,
			.mpf .routes {
				position: absolute;
				inset: 0;
				width: 100%;
				height: 100%;
				object-fit: contain;
			}
			.mpf .routes {
				pointer-events: none;
			}
			.mpf .routes path {
				fill: none;
				stroke-linecap: round;
				stroke-linejoin: round;
			}
			.mpf .broken {
				stroke-opacity: 0.95;
				animation: mpf-alert 1.6s ease-in-out infinite;
			}
			@keyframes mpf-alert {
				50% {
					stroke-opacity: 0.45;
				}
			}
			.mpf .flow .track {
				stroke-opacity: 0.16;
			}
			.mpf .flow .glow {
				stroke-opacity: 0.32;
				filter: blur(6px);
			}
			.mpf .flow .core {
				stroke: #fff;
				stroke-opacity: 0.7;
			}
			.mpf .flow .glow,
			.mpf .flow .dash,
			.mpf .flow .core {
				animation-name: mpf-flow;
				animation-timing-function: linear;
				animation-iteration-count: infinite;
			}
			@keyframes mpf-flow {
				from {
					stroke-dashoffset: 0;
				}
				to {
					stroke-dashoffset: -100;
				}
			}
			.mpf .soc-badge text {
				font:
					600 30px/1 system-ui,
					sans-serif;
				font-variant-numeric: tabular-nums;
			}
			.mpf .soc-fill {
				transition:
					y 0.6s,
					height 0.6s;
			}

			/* ----- tiles ----- */
			.mpf .tile {
				--accent: ${C.teal};
				background: #061c2ee6;
				border: 1px solid color-mix(in srgb, var(--accent) 25%, transparent);
				border-radius: 16px;
				padding: 12px 14px;
				display: flex;
				flex-direction: column;
				gap: 6px;
				min-width: 0;
			}
			.mpf .solar {
				--accent: ${col.solar};
			}
			.mpf .battery {
				--accent: ${col.battery};
			}
			.mpf .load {
				--accent: ${col.load};
			}
			.mpf .inverter {
				--accent: ${C.inverter};
			}
			.mpf .grid {
				--accent: ${col.grid};
			}
			.mpf .generator {
				--accent: #fb923c;
			}
			.mpf .grid.off {
				--accent: ${gridOffColour};
				box-shadow: 0 0 0 1px
					color-mix(in srgb, ${gridOffColour} 40%, transparent) inset;
			}
			.mpf button {
				font: inherit;
				color: inherit;
				background: none;
				border: 0;
				padding: 0;
				text-align: left;
				cursor: pointer;
			}
			.mpf button:disabled {
				cursor: default;
			}
			.mpf button:focus-visible {
				outline: 2px solid var(--accent);
				outline-offset: 3px;
				border-radius: 8px;
			}
			.mpf .head {
				display: flex;
				align-items: center;
				gap: 8px;
				width: 100%;
			}
			.mpf .head ha-icon {
				--mdc-icon-size: 20px;
				color: var(--accent);
			}
			.mpf .title {
				font-size: 13px;
				color: var(--muted);
				flex: 1;
			}
			.mpf .pill {
				display: inline-flex;
				align-items: center;
				gap: 5px;
				font-size: 11px;
				padding: 2px 8px;
				border-radius: 999px;
				background: color-mix(in srgb, var(--accent) 16%, transparent);
				color: var(--accent);
				white-space: nowrap;
			}
			.mpf .dot {
				width: 8px;
				height: 8px;
				border-radius: 50%;
				display: inline-block;
			}
			.mpf .value {
				font-size: 24px;
				font-weight: 600;
				color: var(--accent);
				font-variant-numeric: tabular-nums;
			}
			.mpf .bar {
				height: 6px;
				border-radius: 999px;
				background: #ffffff14;
				overflow: hidden;
			}
			.mpf .bar > span {
				display: block;
				height: 100%;
				background: var(--accent);
				border-radius: inherit;
				transition: width 0.6s;
			}
			.mpf .rows {
				list-style: none;
				margin: 0;
				padding: 0;
				display: flex;
				flex-direction: column;
				gap: 2px;
			}
			.mpf .row {
				display: flex;
				align-items: center;
				gap: 8px;
				width: 100%;
				padding: 4px 2px;
				border-radius: 8px;
				font-size: 12px;
			}
			.mpf .row:not(:disabled):hover {
				background: #ffffff0d;
			}
			.mpf .row ha-icon {
				--mdc-icon-size: 16px;
				color: var(--muted);
			}
			.mpf .lbl {
				flex: 1;
				color: var(--muted);
				overflow: hidden;
				text-overflow: ellipsis;
				white-space: nowrap;
			}
			.mpf .row strong {
				font-weight: 500;
				font-variant-numeric: tabular-nums;
				white-space: nowrap;
			}
			.mpf .row .sub {
				font-size: 11px;
				color: var(--muted);
				font-variant-numeric: tabular-nums;
				white-space: nowrap;
			}
			.mpf .share {
				height: 3px;
				margin: 0 2px 3px;
				border-radius: 999px;
				background: #ffffff0f;
				overflow: hidden;
			}
			.mpf .share.indent {
				margin-left: 26px;
			}
			.mpf .share > span {
				display: block;
				height: 100%;
				border-radius: inherit;
				background: var(--accent);
				opacity: 0.7;
				transition: width 0.6s;
			}
			.mpf .string {
				display: grid;
				grid-template-columns: auto 1fr;
				gap: 2px 10px;
				padding: 6px 2px;
				border-top: 1px solid #ffffff0f;
				width: 100%;
			}
			.mpf .string .name {
				font-size: 12px;
				color: var(--muted);
				grid-row: span 2;
				align-self: center;
			}
			.mpf .string .metrics {
				display: flex;
				justify-content: flex-end;
				gap: 10px;
				font-size: 12px;
				font-variant-numeric: tabular-nums;
			}
			.mpf .string .metrics b {
				color: var(--accent);
				font-weight: 600;
			}

			/* ----- narrow cards ----- */
			@container (max-width:640px) {
				.mpf .body.side {
					flex-wrap: wrap;
				}
			}
			@container (max-width:420px) {
				.mpf .value {
					font-size: 20px;
				}
				.mpf header {
					padding: 14px 16px 8px;
				}
				.mpf .body {
					padding: 0 10px 12px;
					gap: 10px;
				}
				.mpf .tiles {
					gap: 8px;
				}
			}
			@media (prefers-reduced-motion: reduce) {
				.mpf .flow .glow,
				.mpf .flow .core,
				.mpf .soc-pulse {
					display: none;
				}
				.mpf .flow .dash,
				.mpf .broken {
					animation: none;
				}
			}
		</style>
		<ha-card class="mpf" style=${cardVars}>
			${
				m.show_header === false
					? nothing
					: html` <header>
							<h2>${m.title ?? 'Energy'}</h2>
							<span class="subtitle">${m.subtitle ?? 'Home power flow'}</span>
							${
								autarky !== null
									? html`<span
											class="autarky"
											title=${
												autarkyMode === 'energy'
													? 'Self-sufficiency today: share of energy not drawn from the grid'
													: 'Self-sufficiency now: share of power not drawn from the grid'
											}
										>
											<ha-icon .icon=${'mdi:home-battery-outline'}></ha-icon
											>${Math.round(autarky)}%
											<small>self-sufficient</small></span
										>`
									: nothing
							}
						</header>`
			}

			<div class="body ${layout} ${position}">
				<div class="scene">
					<img
						class="art"
						src=${image}
						@error=${onImgError}
						alt="Home with rooftop solar, grid connection, inverter and battery"
					/>
					<svg class="routes" viewBox="0 0 1536 1024" aria-hidden="true">
						${
							config.show_grid
								? flow(
										'grid-flow',
										'M250 278 Q370 367 520 402',
										grid,
										gridOn,
										(grid ?? 0) < 0,
										gridOff ? gridOffColour : col.grid,
										gridOff,
									)
								: nothing
						}
						${
							config.show_solar
								? flow(
										'solar-flow',
										'M936 282 C976 294 948 408 990 438 Q1026 452 1026 500',
										solar,
										solarOn,
										false,
										col.solar,
									)
								: nothing
						}
						${
							config.show_battery
								? flow(
										'battery-flow',
										'M1068 620 L1070 674 Q1070 694 1100 680 L1180 657',
										battFlow,
										battOn && !floating,
										(battFlow ?? 0) > 0,
										col.battery,
									)
								: nothing
						}
						${flow(
							'load-flow',
							'M962 589 L920 577 Q910 573 890 580 L850 593 L778 569',
							load,
							loadOn,
							(load ?? 0) < 0,
							col.load,
						)}
						${gauge}
					</svg>
				</div>

				<div class="tiles">
					${
						config.show_solar
							? tile(
									'solar',
									'Solar',
									'mdi:solar-power-variant',
									power(solar),
									solarOn ? 'Generating' : localize('common.idle'),
									entityOf('pv_total') ?? entityOf('pv1_power_186'),
									html`${strings.map(
										(s) =>
											html` <button
												class="string"
												?disabled=${!s.entity}
												@click=${(e: Event) => moreInfo(e, s.entity)}
												aria-label="${s.name}: ${s.watts}, ${s.volts}, ${s.amps}"
											>
												<span class="name">${s.name}</span>
												<span class="metrics"
													><b>${s.watts}</b><span>${s.volts}</span
													><span>${s.amps}</span></span
												>
											</button>`,
									)}
									${rows([
										config.solar?.show_daily && configured('day_pv_energy_108')
											? {
													label: 'Today',
													value: fmt(data.stateDayPVEnergy, dpe),
													entity: entityOf('day_pv_energy_108'),
												}
											: { label: '', value: null },
										{
											label: 'Forecast remaining',
											icon: 'mdi:weather-sunny-alert',
											value:
												configured('remaining_solar') && data.remainingSolar
													? String(data.remainingSolar)
													: null,
											entity: entityOf('remaining_solar'),
										},
									])}`,
								)
							: nothing
					}
					${
						config.show_battery
							? tile(
									'battery',
									'Battery',
									battIcon,
									socValid ? `${soc}%` : '—',
									battState,
									entityOf('battery_soc_184'),
									html`<div
											class="bar"
											role="progressbar"
											aria-label="Battery charge"
											aria-valuemin="0"
											aria-valuemax="100"
											aria-valuenow=${socValid ? soc : 0}
										>
											<span
												style="width:${socValid ? Math.min(100, Math.max(0, soc)) : 0}%"
											></span>
										</div>
										${rows(battRows)}`,
								)
							: nothing
					}
					${tile(
						'load',
						'Home',
						'mdi:home-lightning-bolt-outline',
						power(load),
						loadOn ? 'Consuming' : localize('common.idle'),
						entityOf('essential_power'),
						rows(loadRows),
					)}
					${tile(
						'inverter',
						'Inverter',
						'mdi:solar-power',
						invStatus,
						cap(config.inverter?.model ?? ''),
						entityOf('inverter_status_59'),
						rows(invRows),
						'',
						invDot,
					)}
					${
						config.show_grid
							? tile(
									'grid',
									'Grid',
									gridOff
										? 'mdi:transmission-tower-off'
										: 'mdi:transmission-tower',
									power(grid),
									gridState,
									entityOf('grid_ct_power_172'),
									rows(gridRows),
									gridOff ? 'off' : '',
								)
							: nothing
					}
					${
						m.show_generator
							? tile(
									'generator',
									genName,
									'mdi:engine',
									power(genW),
									!genConnected
										? 'Disconnected'
										: genOn
											? 'Running'
											: localize('common.idle'),
									entityOf('aux_power_166'),
									rows(genRows),
								)
							: nothing
					}
				</div>
			</div>
		</ha-card>`;
}
