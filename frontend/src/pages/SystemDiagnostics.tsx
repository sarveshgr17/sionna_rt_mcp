import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Play, RefreshCw } from "lucide-react";
import { useEnvironment, useMcpHealth, useScenes } from "@/hooks/useMcp";
import { mcpClient } from "@/services/mcp/client";

const SAMPLE_TOOL_ARGS: Record<string, Record<string, any>> = {
  check_environment: {},
  list_scenes: {},
  list_experiments: {},
  run_simulation: {
    scene: "munich",
    frequency_hz: 3.5e9,
    tx_position: [0.0, 0.0, 35.0],
    rx_position: [60.0, 20.0, 1.5],
    tx_power_dbm: 30.0,
  },
  generate_radio_map: {
    scene_name: "simple_street_canyon",
    frequency_hz: 3.5e9,
    tx_position: [-20.0, 0.0, 15.0],
    tx_power_dbm: 30.0,
    cell_size: 10.0,
    samples_per_tx: 10000,
  },
  get_experiment_details: { experiment_id: "" },
};

export function SystemDiagnostics() {
  const { data: health, isFetching: healthFetching, refetch: refetchHealth } = useMcpHealth();
  const { data: env, refetch: refetchEnv } = useEnvironment();
  const { refetch: refetchScenes } = useScenes();

  const [selectedTool, setSelectedTool] = useState<string>("check_environment");
  const [testArgs, setTestArgs] = useState<string>("{}");
  const [toolResult, setToolResult] = useState<any>(null);
  const [toolRunning, setToolRunning] = useState<boolean>(false);
  const [toolError, setToolError] = useState<string | null>(null);

  const handleSelectTool = (toolName: string) => {
    setSelectedTool(toolName);
    setTestArgs(JSON.stringify(SAMPLE_TOOL_ARGS[toolName] ?? {}, null, 2));
    setToolError(null);
  };

  const handleRunTestTool = async () => {
    setToolRunning(true);
    setToolError(null);
    setToolResult(null);
    let parsedArgs: Record<string, any> = {};
    try {
      parsedArgs = JSON.parse(testArgs || "{}");
    } catch (err: any) {
      setToolError(`Invalid JSON arguments: ${err.message}`);
      setToolRunning(false);
      return;
    }
    try {
      const res = await mcpClient.callTool(selectedTool, parsedArgs);
      setToolResult(res);
    } catch (err: any) {
      setToolError(err.message || String(err));
    } finally {
      setToolRunning(false);
    }
  };

  const isConnected = health?.mcp_connected ?? false;
  const tools = health?.tools || [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900 tracking-tight">System &amp; Diagnostics</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Runtime status for Sionna RT, Mitsuba, and the MCP tool server.
          </p>
        </div>
        <button
          type="button"
          onClick={() => { refetchHealth(); refetchEnv(); refetchScenes(); }}
          className="btn-secondary self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${healthFetching ? "animate-spin" : ""}`} />
          <span>Recheck Status</span>
        </button>
      </div>

      {/* 4-column Runtime Strip */}
      <div className="card-technical overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-border">
          <div className="px-5 py-4">
            <div className="flex items-center justify-between text-[11px] text-slate-500 uppercase tracking-wider">
              <span>MCP Server</span>
              <span className={`w-2 h-2 rounded-full ${isConnected ? "bg-signal-emerald" : "bg-signal-crimson"}`} />
            </div>
            <div className="mt-1.5 text-base font-semibold text-slate-900">
              {isConnected ? "Connected" : "Disconnected"}
            </div>
            <div className="mt-0.5 text-xs font-mono text-slate-500 truncate tabular-nums">
              {health?.mcp_server_url || "—"}
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="flex items-center justify-between text-[11px] text-slate-500 uppercase tracking-wider">
              <span>Sionna RT</span>
              {env?.is_usable ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-signal-emerald" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 text-slate-400" />
              )}
            </div>
            <div className="mt-1.5 text-base font-semibold font-mono text-slate-900 tabular-nums">
              {env?.sionna_version ? `v${env.sionna_version}` : "—"}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              {env ? `Python ${env.python_version}` : "Checking Python runtime…"}
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="text-[11px] text-slate-500 uppercase tracking-wider">Mitsuba Renderer</div>
            <div className="mt-1.5 text-base font-semibold font-mono text-slate-900 tabular-nums">
              {env?.mitsuba_version ? `v${env.mitsuba_version}` : "—"}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">Optics &amp; ray tracer</div>
          </div>

          <div className="px-5 py-4">
            <div className="text-[11px] text-slate-500 uppercase tracking-wider">Active Variant</div>
            <div className="mt-1.5 text-sm font-semibold font-mono text-slate-900 truncate tabular-nums">
              {env?.backend || "—"}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              {env?.is_usable ? "Engine ready" : "Waiting for check_environment"}
            </div>
          </div>
        </div>
      </div>

      {/* MCP Tool Explorer — Split Pane */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Tools List */}
        <div className="lg:col-span-5 card-technical overflow-hidden">
          <div className="px-4 py-2.5 border-b border-border flex items-center justify-between bg-chrome">
            <h2 className="text-sm font-semibold text-slate-900">MCP Tools</h2>
            <span className="text-[11px] font-mono text-slate-500 tabular-nums">{tools.length} registered</span>
          </div>
          <div className="divide-y divide-border/60 max-h-[480px] overflow-y-auto">
            {tools.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No tools discovered yet. Verify that the MCP server is running.
              </div>
            ) : (
              tools.map((t) => {
                const isSelected = selectedTool === t.name;
                return (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => handleSelectTool(t.name)}
                    className={`w-full text-left px-4 py-3 transition-colors relative ${
                      isSelected
                        ? "bg-cobalt-tint border-l-2 border-l-cobalt"
                        : "hover:bg-chrome border-l-2 border-l-transparent"
                    }`}
                  >
                    <div className="font-mono text-xs font-semibold text-slate-900">{t.name}</div>
                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{t.description}</p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Tool Runner */}
        <div className="lg:col-span-7 card-technical p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Tool Inspector</h2>
              <span className="text-xs font-mono text-cobalt">{selectedTool}</span>
            </div>
            <button type="button" onClick={handleRunTestTool} disabled={toolRunning} className="btn-primary py-1.5 text-xs">
              {toolRunning ? (
                <><RefreshCw className="w-3.5 h-3.5 animate-spin" /><span>Running…</span></>
              ) : (
                <><Play className="w-3.5 h-3.5 fill-white" /><span>Execute</span></>
              )}
            </button>
          </div>

          <div>
            <label htmlFor="tool-args-json" className="field-label">Arguments (JSON)</label>
            <textarea
              id="tool-args-json"
              rows={7}
              value={testArgs}
              onChange={(e) => setTestArgs(e.target.value)}
              className="w-full font-mono text-xs p-3 rounded border border-viewport-border bg-viewport-bg text-viewport-text focus:outline-none focus:ring-2 focus:ring-cobalt/30"
            />
          </div>

          {toolError && (
            <div className="p-3 rounded bg-signal-crimsonBg border border-red-200 text-xs text-signal-crimson flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-mono break-all">{toolError}</span>
            </div>
          )}

          {toolResult && (
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-600">Response</div>
              <div className="max-h-72 overflow-y-auto bg-viewport-bg text-viewport-text p-3.5 rounded font-mono text-xs border border-viewport-border">
                <pre>{JSON.stringify(toolResult, null, 2)}</pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
