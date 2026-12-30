import { Suspense } from "react";
import { connection } from "next/server";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { getDashboardStats, listOrders } from "@/services/order.service";
import { getPriorityRecommendations } from "@/services/priority.service";

async function DashboardLoader() {
  await connection();
  const [stats, orders, priorities] = await Promise.all([
    getDashboardStats(),
    listOrders({ sort: "dueDate_asc", page: 1, pageSize: 25 }),
    getPriorityRecommendations(),
  ]);

  return (
    <DashboardClient
      initialStats={stats}
      initialOrders={orders}
      initialPriorities={priorities}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-20 animate-pulse rounded-lg border border-slate-200 bg-white" />
            ))}
          </div>
          <div className="mt-6 h-64 animate-pulse rounded-lg border border-slate-200 bg-white" />
        </div>
      }
    >
      <DashboardLoader />
    </Suspense>
  );
}
