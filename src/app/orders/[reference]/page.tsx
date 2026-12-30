import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { OrderDetailClient } from "@/components/orders/order-detail-client";
import { getOrderByReference } from "@/services/order.service";

async function OrderDetailLoader({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  await connection();
  const { reference } = await params;
  const order = await getOrderByReference(reference);

  if (!order) {
    notFound();
  }

  return <OrderDetailClient initialOrder={order} />;
}

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 sm:px-6">
          <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />
          <div className="h-32 animate-pulse rounded-lg border border-slate-200 bg-white" />
          <div className="h-72 animate-pulse rounded-lg border border-slate-200 bg-white" />
        </div>
      }
    >
      <OrderDetailLoader params={params} />
    </Suspense>
  );
}
