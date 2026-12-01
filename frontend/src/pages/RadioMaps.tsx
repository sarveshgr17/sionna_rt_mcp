import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  Download,
  Map as MapIcon,
  Play,
  RotateCcw,
} from "lucide-react";
import { useGenerateRadioMap } from "@/hooks/useMcp";
import { useActiveScene } from "@/context/SceneContext";
import { RadioMapParams, RadioMapResult } from "@/types/mcp";
import { mcpClient } from "@/services/mcp/client";

export function RadioMaps() {
  const generateMutation = useGenerateRadioMap();
  const { activeScene, setActiveScene, currentSceneConfig, allScenes } = useActiveScene();

  const [experimentName, setExperimentName] = useState<string>("Coverage Study");
  const [freqGHz, setFreqGHz] = useState<number>(3.5);
  const [txPos, setTxPos] = useState<[number, number, number]>(currentSceneConfig.defaultTx);
  const [txPowerDbm, setTxPowerDbm] = useState<number>(30.0);

  const [receiverHeight, setReceiverHeight] = useState<number>(1.5);
  const [cellSize, setCellSize] = useState<number>(currentSceneConfig.defaultCellSize);
  const [regionMode, setRegionMode] = useState<"auto" | "manual">("auto");
  const [autoMargin, setAutoMargin] = useState<number>(currentSceneConfig.defaultAutoMargin);
  const [xMin, setXMin] = useState<number>(-100);
  const [xMax, setXMax] = useState<number>(100);
  const [yMin, setYMin] = useState<number>(-100);
  const [yMax, setYMax] = useState<number>(100);

  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [antennaType, setAntennaType] = useState<string>("isotropic");
  const [polarization, setPolarization] = useState<string>("V");
  const [samplesPerTx, setSamplesPerTx] = useState<number>(50000);
  const [maxDepth, setMaxDepth] = useState<number>(3);
  const [enableLos, setEnableLos] = useState<boolean>(true);
  const [enableSpecular, setEnableSpecular] = useState<boolean>(true);
  const [enableDiffraction, setEnableDiffraction] = useState<boolean>(true);
  const [enableScattering, setEnableScattering] = useState<boolean>(false);

  const [activeMetric, setActiveMetric] = useState<"rss" | "path_gain">("rss");
  const [result, setResult] = useState<RadioMapResult | null>(null);

  useEffect(() => {
    setTxPos(currentSceneConfig.defaultTx);
    setCellSize(currentSceneConfig.defaultCellSize);
    setAutoMargin(currentSceneConfig.defaultAutoMargin);
  }, [activeScene, currentSceneConfig]);

  const handleGenerate = async () => {
    const params: RadioMapParams = {
      scene_name: activeScene,
      frequency_hz: Math.max(0.001, freqGHz) * 1e9,
      tx_position: txPos,
      tx_power_dbm: txPowerDbm,
      antenna_type: antennaType,
      polarization,
      region_mode: regionMode,
      auto_margin: autoMargin,
      auto_include_tx: true,
      x_min: regionMode === "manual" ? xMin : null,
      x_max: regionMode === "manual" ? xMax : null,
      y_min: regionMode === "manual" ? yMin : null,
      y_max: regionMode === "manual" ? yMax : null,
      receiver_height: receiverHeight,
      cell_size: Math.max(0.25, cellSize),
      samples_per_tx: Math.max(1000, samplesPerTx),
      max_depth: Math.max(1, maxDepth),
      los: enableLos,
      specular_reflection: enableSpecular,
      diffraction: enableDiffraction,
      scattering: enableScattering,
      experiment_name: experimentName.trim() || null,
    };
    try {
      const res = await generateMutation.mutateAsync(params);
      setResult(res);
    } catch { /* Error displayed via generateMutation.error */ }
  };

  const currentHeatmapPath =
    activeMetric === "rss"
      ? result?.artifact_paths?.rss_heatmap
      : result?.artifact_paths?.path_gain_heatmap;

  const heatmapUrl = currentHeatmapPath ? mcpClient.getArtifactUrl(currentHeatmapPath) : null;

  return (
    <div className="flex h-full overflow-hidden">
      {/* ── Left Inspector Panel ─────────────────────────────────────────── */}
      <div className="w-full lg:w-[360px] lg:shrink-0 flex flex-col border-r border-border bg-chrome overflow-y-auto">
        {/* Inspector Header */}
        <div className="px-4 py-3 border-b border-border shrink-0">
          <span className="text-sm font-semibold text-slate-900">Configuration</span>
        </div>

        {/* Experiment & Scene */}
        <div className="px-4 py-4 space-y-3.5 border-b border-border">
          <p className="text-[10px] font-semibold tracking-widest text-slate-400 uppercase">Experiment</p>
          <div>
            <label htmlFor="rm-name" className="field-label">Experiment Name</label>
            <input
              id="rm-name" type="text"
              value={experimentName}
              onChange={(e) => setExperimentName(e.target.value)}
              placeholder="e.g. Urban 3.5 GHz baseline"
              className="field-input"
            />
          </div>
          <div>
            <label htmlFor="rm-scene" className="field-label">3D Scene</label>
            <select id="rm-scene" value={activeScene} onChange={(e) => setActiveScene(e.target.value)} className="field-input">
              {allScenes.map((s) => <option key={s.name} value={s.name}>{s.label}</option>)}
            </select>
          </div>
        </div>

        {/* Transmitter */}
        <div className="px-4 py-4 space-y-3.5 border-b border-border">
          <p className="text-[10px] font-semibold tracking-widest text-slate-400 uppercase">Transmitter</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rm-freq" className="field-label">Frequency (GHz)</label>
              <input id="rm-freq" type="number" step="0.1" min="0.1" value={freqGHz} onChange={(e) => setFreqGHz(parseFloat(e.target.value) || 0.1)} className="field-input-mono" />
            </div>
            <div>
              <label htmlFor="rm-power" className="field-label">TX Power (dBm)</label>
              <input id="rm-power" type="number" step="1" value={txPowerDbm} onChange={(e) => setTxPowerDbm(parseFloat(e.target.value) || 0)} className="field-input-mono" />
            </div>
          </div>
          <div>
            <span className="field-label">TX Position [X, Y, Z] (m)</span>
            <div className="grid grid-cols-3 gap-2">
              {["X", "Y", "Z"].map((axis, idx) => (
                <label key={`rm-tx-${axis}`} className="relative block">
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
        </div>

        {/* Observation Grid */}
        <div className="px-4 py-4 space-y-3.5 border-b border-border">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-semibold tracking-widest text-slate-400 uppercase">Observation Grid</p>
            {/* Segmented control */}
            <div className="inline-flex rounded border border-border bg-surface p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setRegionMode("auto")}
                className={`px-2 py-0.5 rounded transition-colors ${regionMode === "auto" ? "bg-cobalt text-white font-medium" : "text-slate-500 hover:text-slate-900"}`}
              >
                Auto
              </button>
              <button
                type="button"
                onClick={() => setRegionMode("manual")}
                className={`px-2 py-0.5 rounded transition-colors ${regionMode === "manual" ? "bg-cobalt text-white font-medium" : "text-slate-500 hover:text-slate-900"}`}
              >
                Manual
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rm-height" className="field-label">Plane Height Z (m)</label>
              <input id="rm-height" type="number" step="0.5" value={receiverHeight} onChange={(e) => setReceiverHeight(parseFloat(e.target.value) || 1.5)} className="field-input-mono" />
            </div>
            <div>
              <label htmlFor="rm-cell" className="field-label">Cell Size (m)</label>
              <input id="rm-cell" type="number" step="0.5" min="0.5" value={cellSize} onChange={(e) => setCellSize(parseFloat(e.target.value) || 2)} className="field-input-mono" />
            </div>
          </div>
          {regionMode === "auto" ? (
            <div>
              <label htmlFor="rm-margin" className="field-label">Auto Scene Margin (m)</label>
              <input id="rm-margin" type="number" step="5" min="0" value={autoMargin} onChange={(e) => setAutoMargin(parseFloat(e.target.value) || 0)} className="field-input-mono" />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {[["X Min", xMin, setXMin], ["X Max", xMax, setXMax], ["Y Min", yMin, setYMin], ["Y Max", yMax, setYMax]].map(([label, val, setter]) => (
                <div key={String(label)}>
                  <label className="field-label">{String(label)} (m)</label>
                  <input type="number" value={val as number} onChange={(e) => (setter as (v: number) => void)(parseFloat(e.target.value) || 0)} className="field-input-mono" />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Collapsible Solver Options */}
        <div className="px-4 py-3 border-b border-border">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="w-full flex items-center justify-between text-xs font-medium text-slate-600 hover:text-slate-900 py-0.5"
          >
            <span className="text-[10px] font-semibold tracking-widest text-slate-400 uppercase">Solver &amp; Propagation</span>
            <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${showAdvanced ? "rotate-180" : ""}`} />
          </button>
          {showAdvanced && (
            <div className="mt-3 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rm-samples" className="field-label">Rays per TX</label>
                  <input id="rm-samples" type="number" step="10000" min="1000" value={samplesPerTx} onChange={(e) => setSamplesPerTx(parseInt(e.target.value, 10) || 50000)} className="field-input-mono" />
                </div>
                <div>
                  <label htmlFor="rm-depth" className="field-label">Max Bounces</label>
                  <input id="rm-depth" type="number" min={1} max={10} value={maxDepth} onChange={(e) => setMaxDepth(parseInt(e.target.value, 10) || 3)} className="field-input-mono" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rm-antenna" className="field-label">Antenna</label>
                  <select id="rm-antenna" value={antennaType} onChange={(e) => setAntennaType(e.target.value)} className="field-input">
                    <option value="isotropic">Isotropic</option>
                    <option value="dipole">Dipole</option>
                    <option value="directional">Directional</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="rm-pol" className="field-label">Polarization</label>
                  <select id="rm-pol" value={polarization} onChange={(e) => setPolarization(e.target.value)} className="field-input">
                    <option value="V">Vertical (V)</option>
                    <option value="H">Horizontal (H)</option>
                    <option value="VH">Dual (VH)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-700">
                {[
                  ["Line of sight", enableLos, setEnableLos],
                  ["Reflection", enableSpecular, setEnableSpecular],
                  ["Diffraction", enableDiffraction, setEnableDiffraction],
                  ["Scattering", enableScattering, setEnableScattering],
                ].map(([label, checked, setter]) => (
                  <label key={String(label)} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked as boolean}
                      onChange={(e) => (setter as (v: boolean) => void)(e.target.checked)}
                      className="accent-cobalt rounded"
                    />
                    <span>{String(label)}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky-bottom Execute Bar */}
        <div className="mt-auto px-4 py-4 border-t border-border bg-chrome shrink-0">
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generateMutation.isPending}
            className="btn-primary w-full py-2.5"
          >
            {generateMutation.isPending ? (
              <><RotateCcw className="w-4 h-4 animate-spin" /><span>Computing radio map…</span></>
            ) : (
              <><Play className="w-4 h-4 fill-white" /><span>Generate Radio Map</span></>
            )}
          </button>
          {generateMutation.isError && (
            <div className="mt-2 p-2.5 rounded bg-signal-crimsonBg border border-red-200 text-xs text-signal-crimson flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {generateMutation.error instanceof Error
                  ? generateMutation.error.message
                  : "Radio map generation failed."}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ── Right Fluid Canvas ────────────────────────────────────────────── */}
      <div className="flex-1 min-w-0 flex flex-col overflow-y-auto bg-canvas">
        {/* Heatmap Toolbar */}
        <div className="px-4 py-2.5 border-b border-border bg-surface flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-sm font-semibold text-slate-900">Coverage Heatmap</span>
            {result?.experiment_id && (
              <span className="badge-tech">{result.experiment_id}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {/* Metric segmented control */}
            <div className="inline-flex rounded border border-border bg-chrome p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setActiveMetric("rss")}
                className={`px-2.5 py-1 rounded transition-colors ${activeMetric === "rss" ? "bg-cobalt text-white font-medium" : "text-slate-500 hover:text-slate-900"}`}
              >
                RSS (dBm)
              </button>
              <button
                type="button"
                onClick={() => setActiveMetric("path_gain")}
                className={`px-2.5 py-1 rounded transition-colors ${activeMetric === "path_gain" ? "bg-cobalt text-white font-medium" : "text-slate-500 hover:text-slate-900"}`}
              >
                Path Gain (dB)
              </button>
            </div>
            {heatmapUrl && (
              <a href={heatmapUrl} download className="btn-secondary py-1 px-2.5" title="Download PNG">
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">PNG</span>
              </a>
            )}
          </div>
        </div>

        {/* Heatmap Stage */}
        <div className="flex-1 p-4 flex items-center justify-center min-h-[380px]">
          {heatmapUrl ? (
            <div className="rounded bg-viewport-bg border border-viewport-border p-3 flex items-center justify-center w-full">
              <img
                src={heatmapUrl}
                alt="Radio coverage heatmap"
                className="max-h-[460px] w-auto object-contain rounded"
              />
            </div>
          ) : (
            <div className="w-full min-h-[380px] rounded border border-dashed border-border bg-chrome flex flex-col items-center justify-center text-center p-8">
              <div className="w-10 h-10 rounded bg-surface border border-border flex items-center justify-center text-slate-400 mb-3">
                <MapIcon className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-semibold text-slate-700">No radio map generated yet</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Configure the transmitter and grid on the left, then click Generate Radio Map.
              </p>
            </div>
          )}
        </div>

        {/* Stats Strip */}
        {result && (
          <div className="px-4 pb-4 shrink-0">
            <div className="card-technical overflow-hidden">
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border">
                <div className="px-4 py-3">
                  <div className="text-[11px] text-slate-500">Grid Cells</div>
                  <div className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900">
                    {result.total_cells}{result.grid_dimensions ? ` (${result.grid_dimensions.join("×")})` : ""}
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-[11px] text-slate-500">Coverage</div>
                  <div className="mt-1 text-base font-semibold font-mono tabular-nums text-signal-emerald">
                    {result.coverage_percentage?.toFixed(1)}%
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-[11px] text-slate-500">Mean RSS</div>
                  <div className="mt-1 text-base font-semibold font-mono tabular-nums text-cobalt">
                    {result.mean_rss_dbm?.toFixed(2)} dBm
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-[11px] text-slate-500">RSS Range</div>
                  <div className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900">
                    {result.min_rss_dbm?.toFixed(0)} to {result.max_rss_dbm?.toFixed(0)} dBm
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
