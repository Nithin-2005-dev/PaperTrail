"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Calendar, FileCheck2, LayoutDashboard, SearchCheck } from "lucide-react";
import { FIXED_TODAY } from "@/config/business";
import { formatDisplayDate } from "@/domain/business-calendar";
import { cn } from "@/lib/utils";

export function AppHeader() {
  const pathname = usePathname();

  const isOps = pathname.startsWith("/dashboard") || pathname.startsWith("/orders");
  const isTrack = pathname.startsWith("/track");

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5 text-slate-900">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <FileCheck2 className="h-4 w-4" />
            </div>
            <div>
              <span className="text-base font-semibold tracking-tight">PaperTrail</span>
              <span className="ml-2 hidden rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-block">
                Operations
              </span>
            </div>
          </Link>

          <nav aria-label="Main navigation" className="flex items-center gap-1">
            <Link
              href="/dashboard"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                isOps
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <LayoutDashboard className="h-4 w-4" />
              Operations Dashboard
            </Link>
            <Link
              href="/track"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                isTrack
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <SearchCheck className="h-4 w-4" />
              Customer Track
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
          <Calendar className="h-3.5 w-3.5 text-indigo-600" />
          <span>Business Date: {formatDisplayDate(FIXED_TODAY)}</span>
        </div>
      </div>
    </header>
  );
}
