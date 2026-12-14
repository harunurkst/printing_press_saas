"use client";

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

import DashboardHeader from "./DashboardHeader";
import Sidebar from "./Sidebar";
import { useGlobalShortcuts } from "./useGlobalShortcuts";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  useGlobalShortcuts();
  return (
    <TooltipProvider>
      <SidebarProvider>
        <Sidebar />
        <SidebarInset>
          <DashboardHeader />
          <main className="flex-1 p-4 md:p-6">{children}</main>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
