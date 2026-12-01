import React, { useEffect, useRef, useState, useCallback } from "react";
import { useLocation } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeftRight,
  Check,
  ChevronDown,
  Copy,
  Download,
  Play,
  RotateCcw,
} from "lucide-react";
import { RayTracingVisualizer3D } from "@/components/simulation/RayTracingVisualizer3D";
import { useRunSimulation } from "@/hooks/useMcp";
import { SCENE_CONFIGS, useActiveScene } from "@/context/SceneContext";
import { PointToPointParams, PointToPointResult, RecentRunItem } from "@/types/mcp";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const SPEED_OF_LIGHT = 299792458;

function computeRmsDelaySpread(delays: number[], gainsDb: number[]): number | null {
  if (delays.length === 0) return null;
  if (delays.length === 1) return 0;
  const linearPowers = gainsDb.map((g) => Math.pow(10, g / 10));
  const totalPower = linearPowers.reduce((acc, p) => acc + p, 0);
  if (totalPower <= 0) return null;
  const meanDelay = linearPowers.reduce((acc, p, i) => acc + p * delays[i], 0) / totalPower;
  const meanDelaySq =
    linearPowers.reduce((acc, p, i) => acc + p * Math.pow(delays[i], 2), 0) / totalPower;
  return Math.sqrt(Math.max(0, meanDelaySq - Math.pow(meanDelay, 2)));
}

export function PointToPoint() {
  const location = useLocation();
  const runSimMutation = useRunSimulation();
  const { activeScene, setActiveScene, currentSceneConfig, allScenes } = useActiveScene();

  // Essential Parameters
  const [freqGHz, setFreqGHz] = useState<number>(3.5);
  const [txPos, setTxPos] = useState<[number, number, number]>(currentSceneConfig.defaultTx);
  const [rxPos, setRxPos] = useState<[number, number, number]>(currentSceneConfig.defaultRx);
  const [txPowerDbm, setTxPowerDbm] = useState<number>(30.0);

  // Advanced RF & Solver Options
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [maxDepth, setMaxDepth] = useState<number>(2);
  const [antennaType, setAntennaType] = useState<string>("isotropic");
  const [polarization, setPolarization] = useState<string>("V");
  const [numRows, setNumRows] = useState<number>(1);
  const [numCols, setNumCols] = useState<number>(1);
  const [hSpacing, setHSpacing] = useState<number>(0.5);

  const [activeTab, setActiveTab] = useState<"paths" | "cir" | "power" | "json">("paths");
  const [simResult, setSimResult] = useState<PointToPointResult | null>(null);
  const [copiedConfig, setCopiedConfig] = useState(false);
  const prevSceneRef = useRef<string>(activeScene);

  // Load saved P2P run if navigated from Overview -> Inspect
  useEffect(() => {
    const state = location.state as { loadedRun?: RecentRunItem } | null;
    const loadedSim = state?.loadedRun?.metrics?.simulation;
    if (loadedSim) {
      if (loadedSim.scene_name && SCENE_CONFIGS[loadedSim.scene_name]) {
        prevSceneRef.current = loadedSim.scene_name;
        setActiveScene(loadedSim.scene_name);
      }
      if (typeof loadedSim.frequency_hz === "number") {
        setFreqGHz(Number((loadedSim.frequency_hz / 1e9).toFixed(3)));
      }
      if (Array.isArray(loadedSim.tx_position) && loadedSim.tx_position.length === 3) {
        setTxPos(loadedSim.tx_position);
      }
      if (Array.isArray(loadedSim.rx_position) && loadedSim.rx_position.length === 3) {
        setRxPos(loadedSim.rx_position);
      }
      if (typeof loadedSim.tx_power_dbm === "number") {
        setTxPowerDbm(loadedSim.tx_power_dbm);
      }
      setSimResult({
        frequency_hz: loadedSim.frequency_hz,
        tx_position: loadedSim.tx_position,
        rx_position: loadedSim.rx_position,
        tx_power_dbm: loadedSim.tx_power_dbm,
        backend: loadedSim.backend || "llvm_ad_mono_polarized",
        num_paths: loadedSim.num_paths ?? 0,
        total_path_loss: loadedSim.total_path_loss ?? loadedSim.total_path_loss_db ?? null,
        received_power: loadedSim.received_power ?? loadedSim.received_power_dbm ?? null,
        path_delays: loadedSim.path_delays ?? loadedSim.delays_ns ?? [],
        path_distances: loadedSim.path_distances ?? loadedSim.path_distances_m ?? [],
        path_gains: loadedSim.path_gains ?? loadedSim.path_gains_db ?? [],
        interaction_types: loadedSim.interaction_types ?? [],
        simulation_id: state?.loadedRun?.id,
        created_at: state?.loadedRun?.created_at,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);

  // Reset TX/RX to scene defaults only when user switches scene
  useEffect(() => {
    if (prevSceneRef.current === activeScene) return;
    prevSceneRef.current = activeScene;
    setTxPos(currentSceneConfig.defaultTx);
    setRxPos(currentSceneConfig.defaultRx);
    setSimResult(null);
  }, [activeScene, currentSceneConfig]);

  const frequencyHz = Math.max(0.001, freqGHz) * 1e9;
  const wavelengthCm = (SPEED_OF_LIGHT / frequencyHz) * 100;

  const handleExecute = useCallback(async () => {
    const params: PointToPointParams = {
      scene: activeScene,
      frequency_hz: frequencyHz,
      tx_position: txPos,
      rx_position: rxPos,
      tx_power_dbm: txPowerDbm,
      max_depth: maxDepth,
      antenna_type: antennaType,
      polarization,
      num_rows: numRows,
      num_cols: numCols,
      horizontal_spacing: hSpacing,
    };
    try {
      const res = await runSimMutation.mutateAsync(params);
      setSimResult(res);
    } catch {
      // Error surfaced via runSimMutation.error
    }
  }, [
    activeScene, frequencyHz, txPos, rxPos, txPowerDbm,
    maxDepth, antennaType, polarization, numRows, numCols, hSpacing, runSimMutation,
  ]);

  // Keyboard shortcut: Ctrl/Cmd + Enter
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        if (!runSimMutation.isPending) void handleExecute();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleExecute, runSimMutation.isPending]);

  const handleResetDefaults = () => {
    setFreqGHz(3.5);
    setTxPos(currentSceneConfig.defaultTx);
    setRxPos(currentSceneConfig.defaultRx);
    setTxPowerDbm(30.0);
    setMaxDepth(2);
    setAntennaType("isotropic");
    setPolarization("V");
    setNumRows(1);
    setNumCols(1);
    setHSpacing(0.5);
  };

  const handleCopyConfig = async () => {
    const payload: PointToPointParams = {
      scene: activeScene,
      frequency_hz: frequencyHz,
      tx_position: txPos,
      rx_position: rxPos,
      tx_power_dbm: txPowerDbm,
      max_depth: maxDepth,
      antenna_type: antennaType,
      polarization,
      num_rows: numRows,
      num_cols: numCols,
      horizontal_spacing: hSpacing,
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopiedConfig(true);
      setTimeout(() => setCopiedConfig(false), 1800);
    } catch { /* ignore */ }
  };

  const handleExportJson = () => {
    if (!simResult) return;
    const dataStr =
      "data:text/json;charset=utf-8," +
      encodeURIComponent(JSON.stringify(simResult, null, 2));
    const anchor = document.createElement("a");
    anchor.setAttribute("href", dataStr);
    anchor.setAttribute("download", `p2p_simulation_${Date.now()}.json`);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const pathDelays = simResult?.path_delays ?? [];
  const pathDistances = simResult?.path_distances ?? [];
  const pathGains = simResult?.path_gains ?? [];
  const interactionTypes = simResult?.interaction_types ?? [];
  const numPaths = simResult?.num_paths ?? pathDistances.length;

  const rmsDelaySpreadNs = simResult
    ? simResult.rms_delay_spread_ns ?? computeRmsDelaySpread(pathDelays, pathGains)
    : null;

  const hasLos = interactionTypes.some(
    (t) => t.toLowerCase().includes("line of sight") || t.toLowerCase().includes("los")
  );
  const isLosClear = hasLos && numPaths > 0;
  const linearPowerSum = pathGains.reduce((acc, g) => acc + Math.pow(10, g / 10), 0);

  const cirData = pathDelays.map((delay, idx) => ({
    name: `Path ${idx}`,
    delay: Number(delay.toFixed(2)),
    gain: Number((pathGains[idx] ?? -100).toFixed(2)),
    type: interactionTypes[idx] || "Multipath",
  }));

  const powerWaterfallData = simResult
    ? [
        { name: "TX Power", value: simResult.tx_power_dbm, fill: "#0F2954" },
        {
          name: "Path Loss",
          value:
            simResult.total_path_loss != null && Number.isFinite(simResult.total_path_loss)
              ? -simResult.total_path_loss
              : 0,
          fill: "#DC2626",
        },
        {
          name: "Received",
          value:
            simResult.received_power != null && Number.isFinite(simResult.received_power)
              ? simResult.received_power
              : 0,
          fill: "#0284C7",
        },
      ]
    : [];

  const losDistance = hasLos && pathDistances[0] > 0 ? pathDistances[0] : null;
  const fsplTheory =
    losDistance !== null
      ? 20 * Math.log10((4 * Math.PI * losDistance) / (wavelengthCm / 100))
      : null;

  return (
    // Full-height edge-to-edge split-pane workbench
    <div className="flex h-full overflow-hidden">
      {/* ── Left Inspector Panel ─────────────────────────────────────────── */}
      <div className="w-full lg:w-[360px] lg:shrink-0 flex flex-col border-r border-border bg-chrome overflow-y-auto">
        {/* Inspector Header */}
        <div className="px-4 py-3 border-b border-border flex items-center justify-between shrink-0">
          <span className="text-sm font-semibold text-slate-900">Configuration</span>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={handleResetDefaults} className="btn-secondary" title="Reset to defaults">
              <RotateCcw className="w-3 h-3" />
            </button>
            <button type="button" onClick={handleCopyConfig} className="btn-secondary">
              {copiedConfig ? (
                <><Check className="w-3 h-3 text-signal-emerald" /><span>Copied</span></>
              ) : (
                <><Copy className="w-3 h-3" /><span>Copy</span></>
              )}
            </button>
            <button type="button" onClick={handleExportJson} disabled={!simResult} className="btn-secondary">
              <Download className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Scene & RF section */}
        <div className="px-4 py-4 space-y-3.5 border-b border-border">
          <p className="text-[10px] font-semibold tracking-widest text-slate-400 uppercase">Scene &amp; RF</p>
          <div>
            <label htmlFor="p2p-scene" className="field-label">3D Scene</label>
            <select
              id="p2p-scene"
              value={activeScene}
              onChange={(e) => setActiveScene(e.target.value)}
              className="field-input"
            >
              {allScenes.map((s) => (
                <option key={s.name} value={s.name}>{s.label}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="p2p-freq" className="text-xs font-medium text-slate-600">Frequency (GHz)</label>
                <span className="text-[10px] font-mono text-slate-400 tabular-nums">λ {wavelengthCm.toFixed(1)} cm</span>
              </div>
              <input
                id="p2p-freq"
                type="number" step="0.1" min="0.1"
                value={freqGHz}
                onChange={(e) => setFreqGHz(parseFloat(e.target.value) || 0.1)}
                className="field-input-mono"
              />
            </div>
            <div>
              <label htmlFor="p2p-power" className="field-label">TX Power (dBm)</label>
              <input
                id="p2p-power"
                type="number" step="1"
                value={txPowerDbm}
                onChange={(e) => setTxPowerDbm(parseFloat(e.target.value) || 0)}
                className="field-input-mono"
              />
            </div>
          </div>
        </div>

        {/* TX/RX Coordinates section */}
        <div className="px-4 py-4 space-y-3.5 border-b border-border">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-semibold tracking-widest text-slate-400 uppercase">TX / RX Coordinates (m)</p>
            <button
              type="button"
              onClick={() => { const prev = txPos; setTxPos(rxPos); setRxPos(prev); }}
              className="text-[11px] text-slate-500 hover:text-cobalt inline-flex items-center gap-1 transition-colors"
            >
              <ArrowLeftRight className="w-3 h-3" />
              <span>Swap</span>
            </button>
          </div>

          {/* TX Position */}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mb-1.5">
              <span className="w-2 h-2 rounded-full bg-cobalt" />
              <span>Transmitter (TX)</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {["X", "Y", "Z"].map((axis, idx) => (
                <label key={`tx-${axis}`} className="relative block">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400">{axis}</span>
                  <input
                    type="number" step="0.5"
                    value={txPos[idx]}
                    onChange={(e) => {
                      const next: [number, number, number] = [...txPos] as [number, number, number];
                      next[idx] = parseFloat(e.target.value) || 0;
                      setTxPos(next);
                    }}
                    className="field-input-mono pl-6"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* RX Position */}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mb-1.5">
              <span className="w-2 h-2 rounded-sm bg-cyan-500" />
              <span>Receiver (RX)</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {["X", "Y", "Z"].map((axis, idx) => (
                <label key={`rx-${axis}`} className="relative block">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400">{axis}</span>
                  <input
                    type="number" step="0.5"
                    value={rxPos[idx]}
                    onChange={(e) => {
                      const next: [number, number, number] = [...rxPos] as [number, number, number];
                      next[idx] = parseFloat(e.target.value) || 0;
                      setRxPos(next);
                    }}
                    className="field-input-mono pl-6"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Collapsible Solver & Antenna */}
        <div className="px-4 py-3 border-b border-border">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="w-full flex items-center justify-between text-xs font-medium text-slate-600 hover:text-slate-900 py-0.5"
          >
            <span className="text-[10px] font-semibold tracking-widest text-slate-400 uppercase">Solver &amp; Antenna</span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 transition-transform ${showAdvanced ? "rotate-180" : ""}`}
            />
          </button>

          {showAdvanced && (
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="p2p-depth" className="field-label">Max Bounces</label>
                  <input
                    id="p2p-depth"
                    type="number" min={1} max={10}
                    value={maxDepth}
                    onChange={(e) => setMaxDepth(parseInt(e.target.value, 10) || 1)}
                    className="field-input-mono"
                  />
                </div>
                <div>
                  <label htmlFor="p2p-pol" className="field-label">Polarization</label>
                  <select id="p2p-pol" value={polarization} onChange={(e) => setPolarization(e.target.value)} className="field-input">
                    <option value="V">Vertical (V)</option>
                    <option value="H">Horizontal (H)</option>
                    <option value="VH">Dual (VH)</option>
                    <option value="cross">Cross</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="p2p-antenna" className="field-label">Antenna Pattern</label>
                <select id="p2p-antenna" value={antennaType} onChange={(e) => setAntennaType(e.target.value)} className="field-input">
                  <option value="isotropic">Isotropic</option>
                  <option value="dipole">Dipole</option>
                  <option value="directional">Directional (TR 38.901)</option>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="p2p-rows" className="field-label">Rows</label>
                  <input id="p2p-rows" type="number" min={1} max={16} value={numRows} onChange={(e) => setNumRows(Math.max(1, parseInt(e.target.value, 10) || 1))} className="field-input-mono" />
                </div>
                <div>
                  <label htmlFor="p2p-cols" className="field-label">Cols</label>
                  <input id="p2p-cols" type="number" min={1} max={16} value={numCols} onChange={(e) => setNumCols(Math.max(1, parseInt(e.target.value, 10) || 1))} className="field-input-mono" />
                </div>
                <div>
                  <label htmlFor="p2p-spacing" className="field-label">Spacing (λ)</label>
                  <input id="p2p-spacing" type="number" step="0.1" min="0.1" value={hSpacing} onChange={(e) => setHSpacing(parseFloat(e.target.value) || 0.5)} className="field-input-mono" />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky-bottom Execution Bar */}
        <div className="mt-auto px-4 py-4 border-t border-border bg-chrome shrink-0">
          <button
            type="button"
            onClick={handleExecute}
            disabled={runSimMutation.isPending}
            className="btn-primary w-full py-2.5"
          >
            {runSimMutation.isPending ? (
              <><RotateCcw className="w-4 h-4 animate-spin" /><span>Tracing rays…</span></>
            ) : (
              <><Play className="w-4 h-4 fill-white" /><span>Run Simulation</span></>
            )}
          </button>
          <div className="mt-1.5 text-[10px] text-center text-slate-400 font-mono">
            ⌘↵ / Ctrl+Enter
          </div>
          {runSimMutation.isError && (
            <div className="mt-2 p-2.5 rounded bg-signal-crimsonBg border border-red-200 text-xs text-signal-crimson flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {runSimMutation.error instanceof Error
                  ? runSimMutation.error.message
                  : "Simulation failed. Check MCP server status."}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ── Right Fluid Workspace ─────────────────────────────────────────── */}
      <div className="flex-1 min-w-0 flex flex-col overflow-y-auto bg-canvas">
        {/* 3D Viewport — fills a generous height */}
        <div className="flex-1 min-h-[380px] p-3 pb-0">
          <RayTracingVisualizer3D
            txPosition={txPos}
            rxPosition={rxPos}
            paths={pathDistances.map((d, i) => ({
              interaction_type: interactionTypes[i] || "Path",
              path_distance: d,
              delay_ns: pathDelays[i] ?? 0,
              path_gain_db: pathGains[i] ?? -100,
            }))}
            sceneName={activeScene}
          />
        </div>

        {/* Results area */}
        <div className="p-3 space-y-3">
          {!simResult ? (
            <div className="card-technical p-5 text-center text-sm text-slate-500">
              Set TX/RX coordinates and click <strong className="text-slate-700">Run Simulation</strong> to compute propagation paths, path loss, and channel impulse response.
            </div>
          ) : (
            <>
              {/* 4-column KPI strip */}
              <div className="card-technical overflow-hidden">
                <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border">
                  <div className="px-4 py-3">
                    <div className="text-[11px] text-slate-500">Total Path Loss</div>
                    <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-signal-crimson">
                      {simResult.total_path_loss != null && Number.isFinite(simResult.total_path_loss)
                        ? `${simResult.total_path_loss.toFixed(2)} dB`
                        : "∞ dB"}
                    </div>
                  </div>
                  <div className="px-4 py-3">
                    <div className="text-[11px] text-slate-500">Received Power</div>
                    <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-cobalt">
                      {simResult.received_power != null && Number.isFinite(simResult.received_power)
                        ? `${simResult.received_power.toFixed(2)} dBm`
                        : "No signal"}
                    </div>
                  </div>
                  <div className="px-4 py-3">
                    <div className="text-[11px] text-slate-500">Resolved Paths</div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-lg font-semibold font-mono tabular-nums text-slate-900">{numPaths}</span>
                      <span className={`text-[11px] font-medium ${isLosClear ? "text-signal-emerald" : "text-signal-amber"}`}>
                        {isLosClear ? "LOS clear" : numPaths === 0 ? "Blocked" : "NLOS only"}
                      </span>
                    </div>
                  </div>
                  <div className="px-4 py-3">
                    <div className="text-[11px] text-slate-500">RMS Delay Spread</div>
                    <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
                      {rmsDelaySpreadNs !== null && Number.isFinite(rmsDelaySpreadNs)
                        ? `${rmsDelaySpreadNs.toFixed(2)} ns`
                        : "—"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Tabbed Analysis Panel */}
              <div className="card-technical overflow-hidden">
                <div className="px-4 py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5">
                    {[
                      { id: "paths", label: `Paths (${numPaths})` },
                      { id: "cir", label: "Impulse Response" },
                      { id: "power", label: "Power Budget" },
                      { id: "json", label: "Raw JSON" },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id as typeof activeTab)}
                        className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                          activeTab === tab.id
                            ? "bg-cobalt text-white"
                            : "text-slate-500 hover:text-slate-900 hover:bg-chrome"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  {simResult.backend && (
                    <span className="text-[11px] font-mono text-slate-400">{simResult.backend}</span>
                  )}
                </div>

                <div className="p-4">
                  {activeTab === "paths" && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-border text-slate-500 font-medium">
                            <th className="py-2 pr-3">Path</th>
                            <th className="py-2 px-3">Interaction</th>
                            <th className="py-2 px-3">Distance</th>
                            <th className="py-2 px-3">Delay</th>
                            <th className="py-2 px-3">Gain</th>
                            <th className="py-2 px-3">Rx Power</th>
                            <th className="py-2 pl-3 text-right">Share</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60 font-mono tabular-nums">
                          {pathDistances.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-6 text-center text-slate-400 font-sans">
                                No propagation paths resolved between transmitter and receiver.
                              </td>
                            </tr>
                          ) : (
                            pathDistances.map((dist, idx) => {
                              const delay = pathDelays[idx] ?? 0;
                              const gain = pathGains[idx] ?? 0;
                              const rxPwr = simResult.tx_power_dbm + gain;
                              const sharePct =
                                linearPowerSum > 0
                                  ? (Math.pow(10, gain / 10) / linearPowerSum) * 100
                                  : 0;
                              const type = interactionTypes[idx] || "Multipath";
                              const isLos =
                                type.toLowerCase().includes("line of sight") ||
                                type.toLowerCase().includes("los");
                              return (
                                <tr key={idx} className="table-row-hover">
                                  <td className="py-2 pr-3 font-medium text-slate-900">
                                    <span className="inline-flex items-center gap-1.5">
                                      <span className={`w-2 h-2 rounded-full ${isLos ? "bg-cobalt" : "bg-signal-cyan"}`} />
                                      #{idx + 1}
                                    </span>
                                  </td>
                                  <td className="py-2 px-3 font-sans text-slate-700">{type}</td>
                                  <td className="py-2 px-3 text-slate-800">{dist.toFixed(2)} m</td>
                                  <td className="py-2 px-3 text-slate-800">{delay.toFixed(2)} ns</td>
                                  <td className="py-2 px-3 text-signal-crimson">{gain.toFixed(2)} dB</td>
                                  <td className="py-2 px-3 text-cobalt">{rxPwr.toFixed(2)} dBm</td>
                                  <td className="py-2 pl-3 text-right text-slate-500">{sharePct.toFixed(1)}%</td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {activeTab === "cir" && (
                    <div className="h-52 w-full">
                      {cirData.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-xs text-slate-400">
                          No path arrivals to plot.
                        </div>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={cirData} margin={{ top: 10, right: 16, left: 0, bottom: 16 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                            <XAxis dataKey="delay" unit=" ns" stroke="#94A3B8" fontSize={11} tickLine={false} />
                            <YAxis unit=" dB" stroke="#94A3B8" fontSize={11} domain={["auto", "auto"]} tickLine={false} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: "#0B1120",
                                borderColor: "#1E293B",
                                borderRadius: "4px",
                                color: "#E2E8F0",
                                fontSize: "12px",
                                fontFamily: "monospace",
                              }}
                            />
                            <Bar dataKey="gain" fill="#0F2954" barSize={16} radius={[3, 3, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </div>
                  )}

                  {activeTab === "power" && (
                    <div className="h-52 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={powerWaterfallData} margin={{ top: 10, right: 16, left: 0, bottom: 16 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                          <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} tickLine={false} />
                          <YAxis unit=" dBm" stroke="#94A3B8" fontSize={11} tickLine={false} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#0B1120",
                              borderColor: "#1E293B",
                              borderRadius: "4px",
                              color: "#E2E8F0",
                              fontSize: "12px",
                              fontFamily: "monospace",
                            }}
                          />
                          <Bar dataKey="value" barSize={36} radius={[3, 3, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  {activeTab === "json" && (
                    <div className="max-h-64 overflow-y-auto bg-viewport-bg text-viewport-text p-3.5 rounded font-mono text-xs border border-viewport-border">
                      <pre>{JSON.stringify(simResult, null, 2)}</pre>
                    </div>
                  )}

                  {fsplTheory !== null && pathGains[0] !== undefined && (
                    <div className="mt-4 pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                      <span>
                        Free-space reference at{" "}
                        <span className="font-mono tabular-nums">{losDistance?.toFixed(1)} m</span>:{" "}
                        <strong className="font-mono text-slate-900">{fsplTheory.toFixed(2)} dB</strong>
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        LOS path gain: {pathGains[0].toFixed(2)} dB
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
