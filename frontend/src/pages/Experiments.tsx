import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Play,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useExperimentDetails, useExperiments } from "@/hooks/useMcp";
import { useActiveScene } from "@/context/SceneContext";
import { mcpClient } from "@/services/mcp/client";

export function Experiments() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: expData, isLoading, isFetching, refetch } = useExperiments();
  const { activeScene } = useActiveScene();

  const initialId = searchParams.get("id");
  const [selectedId, setSelectedId] = useState<string | null>(initialId);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterBand, setFilterBand] = useState<"all" | "sub6" | "mmwave">("all");
  const [sceneScope, setSceneScope] = useState<"all" | "active">("all");

  useEffect(() => {
    const paramId = searchParams.get("id");
    if (paramId) setSelectedId(paramId);
  }, [searchParams]);

  const closeDrawer = () => {
    setSelectedId(null);
    if (searchParams.has("id")) {
      const next = new URLSearchParams(searchParams);
      next.delete("id");
      setSearchParams(next, { replace: true });
    }
  };

  useEffect(() => {
    if (!selectedId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const { data: details, isLoading: detailsLoading } = useExperimentDetails(
    selectedId || undefined
  );

  const experiments = expData?.experiments || [];

  const filteredExperiments = experiments.filter((exp) => {
    if (sceneScope === "active" && exp.scene_name.toLowerCase() !== activeScene.toLowerCase()) {
      return false;
    }
    const q = searchTerm.trim().toLowerCase();
    if (q) {
      const matchesSearch =
        exp.experiment_id.toLowerCase().includes(q) ||
        (exp.experiment_name && exp.experiment_name.toLowerCase().includes(q)) ||
        exp.scene_name.toLowerCase().includes(q);
      if (!matchesSearch) return false;
    }
    if (filterBand === "sub6") return exp.frequency_hz < 6e9;
    if (filterBand === "mmwave") return exp.frequency_hz >= 6e9;
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900 tracking-tight">Experiments</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {experiments.length} saved radio map coverage studies
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button type="button" onClick={() => refetch()} className="btn-secondary" title="Reload">
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <Link to="/radio-maps" className="btn-primary py-1.5 text-xs">
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>New Radio Map</span>
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="card-technical px-3 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, ID, or scene…"
            className="field-input pl-9 text-xs"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex rounded border border-border bg-chrome p-0.5">
            <button type="button" onClick={() => setSceneScope("all")} className={`px-2.5 py-1 rounded transition-colors ${sceneScope === "all" ? "bg-surface text-slate-900 font-medium shadow-technical" : "text-slate-500 hover:text-slate-900"}`}>All scenes</button>
            <button type="button" onClick={() => setSceneScope("active")} className={`px-2.5 py-1 rounded transition-colors ${sceneScope === "active" ? "bg-surface text-slate-900 font-medium shadow-technical" : "text-slate-500 hover:text-slate-900"}`}>{activeScene}</button>
          </div>
          <div className="inline-flex rounded border border-border bg-chrome p-0.5">
            {[{ id: "all", label: "All bands" }, { id: "sub6", label: "Sub-6 GHz" }, { id: "mmwave", label: "mmWave" }].map((band) => (
              <button
                key={band.id}
                type="button"
                onClick={() => setFilterBand(band.id as typeof filterBand)}
                className={`px-2.5 py-1 rounded transition-colors ${filterBand === band.id ? "bg-surface text-slate-900 font-medium shadow-technical" : "text-slate-500 hover:text-slate-900"}`}
              >
                {band.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Experiments Data Table */}
      {filteredExperiments.length === 0 ? (
        <div className="card-technical p-10 text-center space-y-3">
          <p className="text-sm text-slate-500">
            {isLoading ? "Loading saved experiments…" : "No experiments match the current filters."}
          </p>
          {!isLoading && (
            <div className="flex items-center justify-center gap-2">
              {sceneScope === "active" && experiments.length > 0 && (
                <button type="button" onClick={() => setSceneScope("all")} className="btn-secondary">
                  Show all scenes
                </button>
              )}
              <Link to="/radio-maps" className="btn-primary py-1.5 text-xs">
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Create Radio Map</span>
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="card-technical overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-chrome text-slate-500 font-medium">
                  <th className="py-2.5 px-4">Experiment</th>
                  <th className="py-2.5 px-4">Scene</th>
                  <th className="py-2.5 px-4">Frequency</th>
                  <th className="py-2.5 px-4">Grid</th>
                  <th className="py-2.5 px-4 w-36">Coverage</th>
                  <th className="py-2.5 px-4">Mean RSS</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredExperiments.map((exp) => {
                  const covPct = exp.coverage_percentage ?? 0;
                  return (
                    <tr key={exp.experiment_id} className="table-row-hover">
                      <td className="py-2.5 px-4 max-w-[220px]">
                        <div className="font-medium text-slate-900 truncate text-[13px]">
                          {exp.experiment_name || exp.experiment_id}
                        </div>
                        {exp.experiment_name && (
                          <div className="text-[10px] font-mono text-slate-400 truncate tabular-nums">
                            {exp.experiment_id}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-700 text-[12px]">{exp.scene_name}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-800 text-[12px]">
                        {(exp.frequency_hz / 1e9).toFixed(2)} GHz
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 text-[12px]">
                        {exp.grid_dimensions?.join("×")} ({exp.total_cells})
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-border rounded-full overflow-hidden">
                            <div
                              className="h-full bg-signal-emerald rounded-full"
                              style={{ width: `${Math.min(100, covPct)}%` }}
                            />
                          </div>
                          <span className="font-mono tabular-nums text-[11px] text-signal-emerald shrink-0">
                            {covPct.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums font-medium text-cobalt text-[12px]">
                        {exp.mean_rss_dbm?.toFixed(2)} dBm
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedId(exp.experiment_id)}
                          className="text-cobalt hover:text-cobalt-hover font-medium"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Right-side Slide-over Inspection Drawer */}
      {selectedId && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40 bg-slate-900/30"
            onClick={closeDrawer}
          />
          {/* Drawer */}
          <div className="fixed right-0 top-0 inset-y-0 z-50 w-full max-w-2xl bg-surface border-l border-border shadow-panel flex flex-col">
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-border flex items-start justify-between gap-3 bg-chrome shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-base font-semibold text-slate-900 truncate">
                    {details?.experiment_name || selectedId}
                  </h2>
                  {details && (
                    <span className="badge-tech tabular-nums">{(details.frequency_hz / 1e9).toFixed(2)} GHz</span>
                  )}
                </div>
                <span className="text-xs font-mono text-slate-500 block mt-0.5 truncate tabular-nums">{selectedId}</span>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close details"
                className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-border-subtle transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {detailsLoading || !details ? (
                <div className="py-16 text-center text-sm text-slate-400">
                  Loading experiment metadata and heatmaps…
                </div>
              ) : (
                <>
                  {/* Heatmaps */}
                  {(details.artifact_paths?.rss_heatmap || details.artifact_paths?.path_gain_heatmap) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {details.artifact_paths?.rss_heatmap && (
                        <div className="rounded bg-viewport-bg border border-viewport-border p-2.5 text-center">
                          <span className="text-[11px] text-slate-400 block mb-1.5">RSS (dBm)</span>
                          <img
                            src={mcpClient.getArtifactUrl(details.artifact_paths.rss_heatmap)}
                            alt="RSS Heatmap"
                            className="max-h-56 w-auto mx-auto object-contain rounded"
                          />
                        </div>
                      )}
                      {details.artifact_paths?.path_gain_heatmap && (
                        <div className="rounded bg-viewport-bg border border-viewport-border p-2.5 text-center">
                          <span className="text-[11px] text-slate-400 block mb-1.5">Path Gain (dB)</span>
                          <img
                            src={mcpClient.getArtifactUrl(details.artifact_paths.path_gain_heatmap)}
                            alt="Path Gain Heatmap"
                            className="max-h-56 w-auto mx-auto object-contain rounded"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Specs */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="p-3.5 rounded border border-border bg-chrome space-y-2">
                      <div className="font-semibold text-slate-700 text-[11px] uppercase tracking-wider">Transmitter &amp; RF</div>
                      {[
                        ["Scene", details.scene_name],
                        ["TX Position", `[${details.tx_position?.join(", ")}] m`],
                        ["TX Power", `${details.tx_power_dbm} dBm`],
                        ["Antenna", `${details.antenna_type} (${details.polarization})`],
                      ].map(([k, v]) => (
                        <div key={k} className="flex justify-between">
                          <span className="text-slate-500">{k}</span>
                          <span className="font-mono text-slate-900 tabular-nums">{v}</span>
                        </div>
                      ))}
                    </div>
                    <div className="p-3.5 rounded border border-border bg-chrome space-y-2">
                      <div className="font-semibold text-slate-700 text-[11px] uppercase tracking-wider">Grid &amp; Coverage</div>
                      {[
                        ["Height (Z)", `${details.measurement_height} m`],
                        ["Valid / Total", `${details.valid_cells} / ${details.total_cells}`],
                        ["Coverage", `${details.coverage_percentage?.toFixed(1)}%`],
                        ["Mean RSS", `${details.mean_rss_dbm?.toFixed(2)} dBm`],
                      ].map(([k, v]) => (
                        <div key={k} className="flex justify-between">
                          <span className="text-slate-500">{k}</span>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums">{v}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Array Shapes */}
                  {details.array_shapes && Object.keys(details.array_shapes).length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider">Stored Arrays</div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] font-mono">
                        {Object.entries(details.array_shapes).map(([name, shape]) => (
                          <div key={name} className="flex justify-between bg-chrome px-2.5 py-1.5 rounded border border-border">
                            <span className="text-slate-500 truncate">{name}</span>
                            <span className="text-slate-900 font-semibold tabular-nums">[{(shape as number[]).join("×")}]</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Drawer Footer */}
            <div className="px-5 py-3.5 border-t border-border flex items-center justify-end gap-2 bg-chrome shrink-0">
              <button type="button" onClick={closeDrawer} className="btn-secondary">Close</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
