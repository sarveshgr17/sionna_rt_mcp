import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Layers,
  Map,
  Radio,
  RefreshCw,
  Search,
} from "lucide-react";
import { useTelemetryRecent } from "@/hooks/useMcp";
import { useActiveScene } from "@/context/SceneContext";
import { RecentRunItem } from "@/types/mcp";

const PAGE_SIZE = 8;

function formatTimestamp(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getRunTitle(run: RecentRunItem): string {
  const customName = run.metadata?.experiment_name;
  if (customName && typeof customName === "string" && customName.trim()) {
    return customName;
  }
  return run.id;
}

export function Overview() {
  const navigate = useNavigate();
  const [filterText, setFilterText] = useState("");
  const [sceneScope, setSceneScope] = useState<"active" | "all">("all");
  const [page, setPage] = useState(1);

  const { activeScene, currentSceneConfig } = useActiveScene();
  const {
    data: telemetry,
    isLoading,
    isFetching,
    refetch: refetchTelemetry,
  } = useTelemetryRecent();

  const totalRuns = telemetry?.total_runs ?? 0;
  const p2pRuns = telemetry?.p2p_runs ?? 0;
  const radioRuns = telemetry?.radio_map_runs ?? 0;
  const recentRuns = telemetry?.recent_runs ?? [];
  const latest = telemetry?.latest_execution ?? recentRuns[0] ?? null;

  const filteredRuns = useMemo(() => {
    const query = filterText.trim().toLowerCase();
    return recentRuns.filter((r) => {
      if (sceneScope === "active" && r.scene.toLowerCase() !== activeScene.toLowerCase()) {
        return false;
      }
      if (!query) return true;
      const name = String(r.metadata?.experiment_name ?? "").toLowerCase();
      return (
        r.id.toLowerCase().includes(query) ||
        name.includes(query) ||
        r.scene.toLowerCase().includes(query) ||
        r.type.toLowerCase().includes(query) ||
        r.carrier.toLowerCase().includes(query)
      );
    });
  }, [recentRuns, sceneScope, activeScene, filterText]);

  const totalPages = Math.max(1, Math.ceil(filteredRuns.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedRuns = filteredRuns.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleInspectRun = (run: RecentRunItem) => {
    if (run.type === "p2p") {
      navigate("/p2p", { state: { loadedRun: run } });
    } else {
      navigate(`/experiments?id=${encodeURIComponent(run.id)}`);
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Header + Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900 tracking-tight">
            Workspace Overview
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Ray-tracing simulations, coverage maps, and propagation analysis.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link to="/p2p" className="btn-primary text-xs py-1.5">
            <Radio className="w-3.5 h-3.5" />
            <span>New P2P Trace</span>
          </Link>
          <Link to="/radio-maps" className="btn-secondary">
            <Map className="w-3.5 h-3.5" />
            <span>Radio Map</span>
          </Link>
        </div>
      </div>

      {/* Unified Telemetry Strip */}
      <div className="card-technical overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-border">
          {/* Total Simulations */}
          <div className="px-5 py-4">
            <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Total Simulations</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                {isLoading ? "—" : totalRuns}
              </span>
              <span className="text-xs text-slate-400">runs</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
              {isLoading ? "Loading…" : `${p2pRuns} P2P · ${radioRuns} Maps`}
            </div>
          </div>

          {/* Active 3D Scene */}
          <div className="px-5 py-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Active 3D Scene</span>
              <Layers className="w-3.5 h-3.5 text-cobalt" />
            </div>
            <div className="mt-1.5 text-sm font-semibold text-slate-900 truncate">
              {currentSceneConfig.label}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 truncate font-mono">
              {currentSceneConfig.boundary}
            </div>
          </div>

          {/* Latest Execution Metric */}
          <div className="px-5 py-4">
            <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Latest Metric</div>
            {latest ? (
              <>
                <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-cobalt">
                  {latest.received_power != null
                    ? `${latest.received_power.toFixed(2)} dBm`
                    : latest.mean_rss != null
                    ? `${latest.mean_rss.toFixed(2)} dBm`
                    : "—"}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 font-mono truncate tabular-nums">
                  {latest.carrier} · {latest.scene}
                </div>
              </>
            ) : (
              <div className="mt-2 text-xs text-slate-400">
                {isLoading ? "Checking runs…" : "No simulations yet."}
              </div>
            )}
          </div>

          {/* Backend Status */}
          <div className="px-5 py-4">
            <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Active Backend</div>
            <div className="mt-1.5 text-sm font-semibold text-slate-900">MCP + Sionna RT</div>
            <div className="mt-0.5 text-[11px] text-slate-500 font-mono truncate">
              {latest ? formatTimestamp(latest.created_at) : "—"}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Runs Table */}
      <div className="card-technical overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Recent Runs</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Latest P2P traces and radio map experiments
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Scope Toggle */}
            <div className="inline-flex rounded border border-border bg-chrome p-0.5 text-xs">
              <button
                type="button"
                onClick={() => { setSceneScope("all"); setPage(1); }}
                className={`px-2.5 py-1 rounded transition-colors ${
                  sceneScope === "all"
                    ? "bg-surface text-slate-900 font-medium shadow-technical"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                All scenes
              </button>
              <button
                type="button"
                onClick={() => { setSceneScope("active"); setPage(1); }}
                className={`px-2.5 py-1 rounded transition-colors ${
                  sceneScope === "active"
                    ? "bg-surface text-slate-900 font-medium shadow-technical"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {activeScene}
              </button>
            </div>

            {/* Filter Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => { setFilterText(e.target.value); setPage(1); }}
                placeholder="Search runs…"
                className="pl-8 pr-3 py-1 text-xs rounded border border-border bg-surface text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cobalt/20 focus:border-cobalt w-44"
              />
            </div>

            <button
              type="button"
              onClick={() => refetchTelemetry()}
              title="Refresh recent runs"
              className="btn-secondary px-2 py-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-chrome text-slate-500 font-medium">
                <th className="py-2 px-4">Run</th>
                <th className="py-2 px-4">Type</th>
                <th className="py-2 px-4">Scene</th>
                <th className="py-2 px-4">Frequency</th>
                <th className="py-2 px-4">Metric</th>
                <th className="py-2 px-4">Recorded</th>
                <th className="py-2 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {pagedRuns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400 text-xs">
                    {isLoading
                      ? "Loading recent simulation runs…"
                      : "No matching runs found. Launch a Point-to-Point or Radio Map simulation to get started."}
                  </td>
                </tr>
              ) : (
                pagedRuns.map((run) => (
                  <tr
                    key={`${run.type}-${run.id}`}
                    className="table-row-hover"
                  >
                    <td className="py-2 px-4 max-w-[220px]">
                      <div className="font-medium text-slate-900 truncate text-[13px]">
                        {getRunTitle(run)}
                      </div>
                      {getRunTitle(run) !== run.id && (
                        <div className="text-[10px] font-mono text-slate-400 truncate tabular-nums">
                          {run.id}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-4">
                      {run.type === "p2p" ? (
                        <span className="badge-cobalt">P2P</span>
                      ) : (
                        <span className="badge-cyan">Radio Map</span>
                      )}
                    </td>
                    <td className="py-2 px-4 text-slate-700 font-mono text-[12px]">
                      {run.scene}
                    </td>
                    <td className="py-2 px-4 text-slate-700 font-mono tabular-nums text-[12px]">
                      {run.carrier}
                    </td>
                    <td className="py-2 px-4">
                      <div className="font-mono tabular-nums font-medium text-slate-900">
                        {run.received_power != null
                          ? `${run.received_power.toFixed(2)} dBm`
                          : run.mean_rss != null
                          ? `${run.mean_rss.toFixed(2)} dBm`
                          : "—"}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {run.type === "p2p"
                          ? `${run.num_paths ?? 0} paths`
                          : run.total_cells != null
                          ? `${run.total_cells} cells`
                          : ""}
                      </div>
                    </td>
                    <td className="py-2 px-4 text-slate-500 whitespace-nowrap tabular-nums font-mono text-[11px]">
                      {formatTimestamp(run.created_at)}
                    </td>
                    <td className="py-2 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleInspectRun(run)}
                        className="text-cobalt hover:text-cobalt-hover font-medium"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {filteredRuns.length > PAGE_SIZE && (
          <div className="px-4 py-2.5 border-t border-border bg-chrome flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums font-mono">
              {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredRuns.length)} of {filteredRuns.length}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn-secondary py-1 px-2.5"
              >
                Previous
              </button>
              <span className="px-2 font-mono text-[11px] text-slate-700 tabular-nums">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="btn-secondary py-1 px-2.5"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
