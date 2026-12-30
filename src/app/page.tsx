import Link from "next/link";
import { ArrowRight, LayoutDashboard, SearchCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="max-w-2xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          PaperTrail Platform
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
          Order Tracking &amp; Operations Management
        </h1>
        <p className="text-base text-slate-600">
          Select an interface below to manage fulfillment workflows, prioritize daily queues, or check customer order status.
        </p>
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <Card className="transition-colors hover:border-indigo-300">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <LayoutDashboard className="h-5 w-5" />
            </div>
            <CardTitle>Operations Dashboard</CardTitle>
            <CardDescription>
              Internal workspace for managing orders, SLA risk classifications, hold workflows, audit timelines, and Today&apos;s Priority Queue.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              Open Operations Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>

        <Card className="transition-colors hover:border-indigo-300">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <SearchCheck className="h-5 w-5" />
            </div>
            <CardTitle>Customer Order Tracking</CardTitle>
            <CardDescription>
              Self-service status portal where customers look up their order progress using their reference number and email address.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/track"
              className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-xs transition-colors hover:bg-slate-50"
            >
              Go to Customer Portal
              <ArrowRight className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
