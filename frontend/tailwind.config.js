/** @type {import('tailwindcss').Config} */
export default {
	content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
	theme: {
		extend: {
			colors: {
				// ── App Canvas & Surfaces ──────────────────────────────────────────────
				canvas: "#F8FAFC", // cool alabaster main background
				chrome: "#F1F5F9", // sidebar rail, toolbar strips, table headers
				surface: "#FFFFFF", // elevated panels, inputs, primary containers
				"surface-hover": "#F1F5F9",

				// ── Hairline Borders ──────────────────────────────────────────────────
				border: {
					subtle: "#E2E8F0",
					DEFAULT: "#CBD5E1",
					strong: "#94A3B8",
				},

				// ── Primary Accent — Precision Navy Blue ──────────────────────────────
				cobalt: {
					tint: "#EEF2F7", // active row tint, subtle badges
					border: "#B6C4D9",
					DEFAULT: "#0F2954", // primary actions, active nav, key RF metrics
					hover: "#0A1D3D",
					dark: "#061329",
				},

				// ── Telemetry text scale ──────────────────────────────────────────────
				telemetry: {
					text: "#0F172A",
					muted: "#475569",
					dim: "#94A3B8",
				},

				// ── Semantic Signal Colors ────────────────────────────────────────────
				signal: {
					cyan: "#0284C7", // RX indicators, secondary chart series
					cyanBg: "#E0F2FE",
					emerald: "#059669", // connected / LOS clear / high coverage
					emeraldBg: "#ECFDF5",
					amber: "#D97706", // busy / simulating / NLOS
					amberBg: "#FFFBEB",
					crimson: "#DC2626", // errors / offline / attenuation
					crimsonBg: "#FEF2F2",
					// Legacy aliases kept so old signal-green / signal-red classes still compile
					green: "#059669",
					greenBg: "#ECFDF5",
					red: "#DC2626",
					orange: "#D97706",
				},

				// ── Dark Viewport & Code Surfaces (3D WebGL, Heatmaps, JSON) ─────────
				viewport: {
					bg: "#0B1120", // deep navy-slate
					chrome: "#111827", // toolbar surface
					border: "#1E293B",
					text: "#E2E8F0",
				},
			},

			fontFamily: {
				mono: [
					'"JetBrains Mono"',
					'"IBM Plex Mono"',
					"Menlo",
					"Monaco",
					"Consolas",
					"monospace",
				],
				sans: [
					"Inter",
					"-apple-system",
					"BlinkMacSystemFont",
					'"Segoe UI"',
					"Roboto",
					"sans-serif",
				],
			},

			boxShadow: {
				technical: "0 1px 2px 0 rgba(0,0,0,0.04)",
				"technical-md":
					"0 2px 6px 0 rgba(0,0,0,0.06), 0 1px 2px 0 rgba(0,0,0,0.03)",
				panel: "0 0 0 1px rgba(0,0,0,0.06), 0 2px 8px 0 rgba(0,0,0,0.06)",
			},

			borderRadius: {
				technical: "4px",
			},
		},
	},
	plugins: [],
};
