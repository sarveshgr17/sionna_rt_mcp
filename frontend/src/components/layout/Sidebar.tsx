import React from "react";
import { NavLink, Link } from "react-router-dom";
import {
  LayoutDashboard,
  Radio,
  Map,
  FolderGit2,
  Sliders,
  Waves,
  X,
} from "lucide-react";
import { useEnvironment, useMcpHealth } from "@/hooks/useMcp";

const SIMULATION_NAV = [
  { path: "/",           label: "Overview",        icon: LayoutDashboard },
  { path: "/p2p",        label: "Point-to-Point",  icon: Radio },
  { path: "/radio-maps", label: "Radio Maps",       icon: Map },
];

const ANALYSIS_NAV = [
  { path: "/experiments", label: "Experiments", icon: FolderGit2 },
  { path: "/system",      label: "System",      icon: Sliders },
];

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

function NavItem({
  path,
  label,
  icon: Icon,
  end,
  onClick,
}: {
  path: string;
  label: string;
  icon: React.ElementType;
  end?: boolean;
  onClick?: () => void;
}) {
  return (
    <NavLink
      to={path}
      end={end}
      onClick={onClick}
      className={({ isActive }) =>
        `relative flex items-center gap-2.5 px-3 py-1.5 rounded text-[13px] font-medium transition-colors ${
          isActive
            ? "bg-surface text-slate-900 border border-border shadow-technical"
            : "text-slate-500 hover:text-slate-800 hover:bg-surface/60 border border-transparent"
        }`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-4 bg-cobalt rounded-r" />
          )}
          <Icon
            className={`w-4 h-4 shrink-0 ${
              isActive ? "text-cobalt" : "text-slate-400"
            }`}
          />
          <span className="truncate">{label}</span>
        </>
      )}
    </NavLink>
  );
}

export function Sidebar({ mobileOpen = false, onCloseMobile }: SidebarProps) {
  const { data: health } = useMcpHealth();
  const { data: env } = useEnvironment();

  const isConnected = health?.mcp_connected ?? false;
  const isBusy = health?.status === "busy";

  const navContent = (
    <aside className="w-56 border-r border-border bg-chrome flex flex-col justify-between select-none shrink-0 h-screen sticky top-0">
      {/* Brand */}
      <div>
        <div className="h-12 px-4 border-b border-border flex items-center justify-between">
          <Link
            to="/"
            onClick={onCloseMobile}
            className="flex items-center gap-2.5 group"
          >
            <div className="w-6 h-6 rounded bg-cobalt flex items-center justify-center text-white shadow-technical shrink-0">
              <Waves className="w-3.5 h-3.5" />
            </div>
            <div>
              <span className="font-semibold text-[13px] text-slate-900 tracking-tight block leading-tight">
                Sionna Lab
              </span>
              <span className="text-[10px] text-slate-400 block leading-tight font-mono">
                RT Studio
              </span>
            </div>
          </Link>

          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation"
              className="lg:hidden p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-border-subtle"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className="px-2 pt-3 pb-2" aria-label="Primary navigation">
          {/* SIMULATION section */}
          <p className="section-label">Simulation</p>
          <div className="space-y-0.5">
            {SIMULATION_NAV.map((item) => (
              <NavItem
                key={item.path}
                {...item}
                end={item.path === "/"}
                onClick={onCloseMobile}
              />
            ))}
          </div>

          {/* ANALYSIS & RUNTIME section */}
          <p className="section-label mt-3">Analysis &amp; Runtime</p>
          <div className="space-y-0.5">
            {ANALYSIS_NAV.map((item) => (
              <NavItem
                key={item.path}
                {...item}
                onClick={onCloseMobile}
              />
            ))}
          </div>
        </nav>
      </div>

      {/* Compact Runtime Footer */}
      <div className="p-2 border-t border-border">
        <Link
          to="/system"
          onClick={onCloseMobile}
          className="block px-3 py-2 rounded bg-surface hover:bg-surface-hover border border-border transition-colors"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">MCP Engine</span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isBusy
                    ? "bg-signal-amber"
                    : isConnected
                    ? "bg-signal-emerald"
                    : "bg-signal-crimson"
                }`}
              />
              <span
                className={
                  isBusy
                    ? "text-amber-700"
                    : isConnected
                    ? "text-emerald-700"
                    : "text-red-600"
                }
              >
                {isBusy ? "Running" : isConnected ? "Ready" : "Offline"}
              </span>
            </span>
          </div>
          <div className="mt-0.5 text-[10px] font-mono text-slate-400 truncate tabular-nums">
            {env
              ? `Sionna ${env.sionna_version} · Mitsuba ${env.mitsuba_version}`
              : "Checking runtime…"}
          </div>
        </Link>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:block shrink-0">{navContent}</div>

      {/* Mobile slide-over sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative z-10">{navContent}</div>
        </div>
      )}
    </>
  );
}
