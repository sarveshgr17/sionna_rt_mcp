import React from "react";
import { Link, useLocation } from "react-router-dom";
import { Box, ChevronDown, ExternalLink, Menu } from "lucide-react";
import { useMcpHealth } from "@/hooks/useMcp";
import { useActiveScene } from "@/context/SceneContext";

const PAGE_TITLES: Record<string, string> = {
  "/":            "Overview",
  "/p2p":         "Point-to-Point",
  "/radio-maps":  "Radio Maps",
  "/experiments": "Experiments",
  "/system":      "System & Diagnostics",
};

interface HeaderProps {
  onOpenMobileNav?: () => void;
}

export function Header({ onOpenMobileNav }: HeaderProps) {
  const location = useLocation();
  const { data: health } = useMcpHealth();
  const { activeScene, setActiveScene, allScenes } = useActiveScene();

  const pageTitle = PAGE_TITLES[location.pathname] ?? "Overview";
  const isConnected = health?.mcp_connected ?? false;
  const isBusy = health?.status === "busy";

  return (
    <header className="h-12 border-b border-border bg-surface px-4 sm:px-5 flex items-center justify-between gap-4 sticky top-0 z-20 shrink-0">
      {/* Left: Mobile trigger + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        {onOpenMobileNav && (
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation"
            className="lg:hidden p-1.5 rounded border border-border text-slate-500 hover:text-slate-800 hover:bg-chrome"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}

        <div className="flex items-center gap-1.5 text-xs min-w-0">
          <Link to="/" className="text-slate-400 hover:text-slate-700 transition-colors hidden sm:inline shrink-0">
            Sionna Lab
          </Link>
          <span className="hidden sm:inline text-border-strong">/</span>
          <span className="text-slate-800 font-semibold text-sm truncate">
            {pageTitle}
          </span>
        </div>
      </div>

      {/* Right: Scene Selector + Status + Docs */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Global Scene Selector */}
        <div className="relative flex items-center">
          <Box className="w-3.5 h-3.5 text-cobalt absolute left-2.5 pointer-events-none" />
          <select
            value={activeScene}
            onChange={(e) => setActiveScene(e.target.value)}
            aria-label="Active 3D Scene"
            className="appearance-none pl-7 pr-6 py-1 bg-chrome hover:bg-border-subtle rounded border border-border text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-cobalt/20 focus:border-cobalt cursor-pointer transition-colors"
          >
            {allScenes.map((s) => (
              <option key={s.name} value={s.name}>
                {s.label}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3 h-3 text-slate-400 absolute right-2 pointer-events-none" />
        </div>

        {/* Simulator Status Pill */}
        <Link
          to="/system"
          title="View runtime & MCP diagnostics"
          className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium border transition-colors ${
            isBusy
              ? "bg-signal-amberBg text-amber-800 border-amber-200"
              : isConnected
              ? "bg-signal-emeraldBg text-emerald-700 border-emerald-200 hover:bg-emerald-100/70"
              : "bg-signal-crimsonBg text-red-700 border-red-200 hover:bg-red-100/70"
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              isBusy ? "bg-signal-amber" : isConnected ? "bg-signal-emerald" : "bg-signal-crimson"
            }`}
          />
          <span>{isBusy ? "Simulating" : isConnected ? "Ready" : "Offline"}</span>
        </Link>

        {/* Docs */}
        <a
          href="https://nvlabs.github.io/sionna/rt/"
          target="_blank"
          rel="noreferrer"
          className="btn-secondary hidden md:inline-flex"
        >
          <span>Docs</span>
          <ExternalLink className="w-3 h-3 text-slate-400" />
        </a>
      </div>
    </header>
  );
}
