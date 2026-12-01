import React, { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";

// Workbench routes get edge-to-edge split-pane layout
const WORKBENCH_ROUTES = ["/p2p", "/radio-maps"];

export function AppLayout() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const location = useLocation();
  const isWorkbench = WORKBENCH_ROUTES.includes(location.pathname);

  return (
    <div className="flex min-h-screen bg-canvas text-telemetry-text font-sans">
      <Sidebar
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <Header onOpenMobileNav={() => setMobileNavOpen(true)} />
        {isWorkbench ? (
          // Full-height, edge-to-edge workbench — no max-width, no scroll on main
          <main className="flex-1 overflow-hidden h-[calc(100vh-3rem)] flex flex-col">
            <Outlet />
          </main>
        ) : (
          // Standard scrollable page layout
          <main className="flex-1 px-5 py-6 sm:px-7 overflow-y-auto max-w-[1560px] w-full mx-auto">
            <Outlet />
          </main>
        )}
      </div>
    </div>
  );
}
