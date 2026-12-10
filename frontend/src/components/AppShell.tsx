"use client";

import { useState } from "react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

interface AppShellProps {
  breadcrumb: string;
  title: string;
  rightSlot?: React.ReactNode;
  canvasBg?: "white" | "subtle";
  children: React.ReactNode;
}

export function AppShell({
  breadcrumb,
  title,
  rightSlot,
  canvasBg = "white",
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-white">
      <Sidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div
        className={`flex min-w-0 flex-1 flex-col ${
          canvasBg === "subtle" ? "bg-gabay-canvas" : "bg-white"
        }`}
      >
        <div className="mx-auto w-full max-w-[1360px] flex-1 px-6 py-6 lg:px-10">
          <Topbar
            breadcrumb={breadcrumb}
            title={title}
            rightSlot={rightSlot}
            onOpenMobileNav={() => setMobileOpen(true)}
          />
          <main>{children}</main>
        </div>
      </div>
    </div>
  );
}
