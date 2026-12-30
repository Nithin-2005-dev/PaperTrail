"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  OrderActionsModal,
  type OrderActionType,
} from "@/components/orders/order-actions-modal";
import { RiskBadge, StageBadge } from "@/components/orders/status-badges";
import { PriorityQueuePanel } from "@/components/dashboard/priority-queue-panel";
import { formatDisplayDate } from "@/domain/business-calendar";
import { ORDER_STAGES, STAGE_LABELS } from "@/domain/order-rules";
import type { PriorityQueueResult } from "@/domain/priority-scoring";
import type { DashboardStatsDTO, EnrichedOrderDTO } from "@/services/order.service";
import { cn } from "@/lib/utils";

interface OrdersListResponse {
  items: EnrichedOrderDTO[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

interface DashboardClientProps {
  initialStats: DashboardStatsDTO;
  initialOrders: OrdersListResponse;
  initialPriorities: PriorityQueueResult;
}

export function DashboardClient({
  initialStats,
  initialOrders,
  initialPriorities,
}: DashboardClientProps) {
  const [stats, setStats] = React.useState<DashboardStatsDTO>(initialStats);
  const [ordersData, setOrdersData] = React.useState<OrdersListResponse>(initialOrders);
  const [priorities, setPriorities] = React.useState<PriorityQueueResult>(initialPriorities);

  const [stageFilter, setStageFilter] = React.useState<string>("ALL");
  const [riskFilter, setRiskFilter] = React.useState<string>("ALL");
  const [search, setSearch] = React.useState<string>("");
  const [sort, setSort] = React.useState<string>("dueDate_asc");
  const [page, setPage] = React.useState<number>(1);
  const [loadingOrders, setLoadingOrders] = React.useState<boolean>(false);
  const [fetchError, setFetchError] = React.useState<string | null>(null);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [modalAction, setModalAction] = React.useState<OrderActionType | null>(null);
  const [selectedOrder, setSelectedOrder] = React.useState<EnrichedOrderDTO | null>(null);

  const hasActiveFilters =
    stageFilter !== "ALL" || riskFilter !== "ALL" || search.trim().length > 0 || sort !== "dueDate_asc";

  const fetchOrders = React.useCallback(
    async (opts?: {
      nextStage?: string;
      nextRisk?: string;
      nextSearch?: string;
      nextSort?: string;
      nextPage?: number;
    }) => {
      const s = opts?.nextStage ?? stageFilter;
      const r = opts?.nextRisk ?? riskFilter;
      const q = opts?.nextSearch ?? search;
      const srt = opts?.nextSort ?? sort;
      const pg = opts?.nextPage ?? page;

      setLoadingOrders(true);
      setFetchError(null);
      try {
        const params = new URLSearchParams({
          stage: s,
          risk: r,
          search: q,
          sort: srt,
          page: String(pg),
          pageSize: "25",
        });

        const res = await fetch(`/api/orders?${params.toString()}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as {
          ok: boolean;
          data?: OrdersListResponse;
          error?: { message?: string };
        };
        if (!res.ok || !json.ok || !json.data) {
          setFetchError(json.error?.message ?? "Could not load orders.");
          return;
        }
        setOrdersData(json.data);
      } catch {
        setFetchError("Network error while loading orders.");
      } finally {
        setLoadingOrders(false);
      }
    },
    [stageFilter, riskFilter, search, sort, page]
  );

  const refreshAll = React.useCallback(async () => {
    await Promise.all([
      fetchOrders(),
      fetch("/api/dashboard/stats", { cache: "no-store" })
        .then((r) => r.json())
        .then((json: { ok: boolean; data?: DashboardStatsDTO }) => {
          if (json.ok && json.data) setStats(json.data);
        }),
      fetch("/api/dashboard/priorities", { cache: "no-store" })
        .then((r) => r.json())
        .then((json: { ok: boolean; data?: PriorityQueueResult }) => {
          if (json.ok && json.data) setPriorities(json.data);
        }),
    ]);
  }, [fetchOrders]);

  // Debounce search input updates
  const isFirstRender = React.useRef(true);
  React.useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void fetchOrders({ nextPage: 1 });
      setPage(1);
    }, 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  function handleStageChange(nextStage: string) {
    setStageFilter(nextStage);
    setPage(1);
    void fetchOrders({ nextStage, nextPage: 1 });
  }

  function handleRiskChange(nextRisk: string) {
    setRiskFilter(nextRisk);
    setPage(1);
    void fetchOrders({ nextRisk, nextPage: 1 });
  }

  function handleSortChange(nextSort: string) {
    setSort(nextSort);
    setPage(1);
    void fetchOrders({ nextSort, nextPage: 1 });
  }

  function handlePageChange(nextPage: number) {
    setPage(nextPage);
    void fetchOrders({ nextPage });
  }

  function handleClearFilters() {
    setStageFilter("ALL");
    setRiskFilter("ALL");
    setSearch("");
    setSort("dueDate_asc");
    setPage(1);
    void fetchOrders({
      nextStage: "ALL",
      nextRisk: "ALL",
      nextSearch: "",
      nextSort: "dueDate_asc",
      nextPage: 1,
    });
  }

  function openActionModal(order: EnrichedOrderDTO, action: OrderActionType) {
    setSelectedOrder(order);
    setModalAction(action);
    setModalOpen(true);
  }

  const summaryCards = [
    {
      label: "Total Orders",
      value: stats.totalOrders,
      tone: "text-slate-900",
      border: "border-slate-200",
      onClick: handleClearFilters,
      active: !hasActiveFilters,
    },
    {
      label: "Open Orders",
      value: stats.openOrders,
      tone: "text-indigo-700",
      border: "border-slate-200",
      onClick: () => {
        setStageFilter("ALL");
        setRiskFilter("ALL");
        void fetchOrders({ nextStage: "ALL", nextRisk: "ALL", nextPage: 1 });
      },
      active: false,
    },
    {
      label: "Late Orders",
      value: stats.lateOrders,
      tone: "text-red-600",
      border: "border-red-200/80",
      onClick: () => handleRiskChange(riskFilter === "LATE" ? "ALL" : "LATE"),
      active: riskFilter === "LATE",
    },
    {
      label: "At-Risk Orders",
      value: stats.atRiskOrders,
      tone: "text-amber-600",
      border: "border-amber-200/80",
      onClick: () => handleRiskChange(riskFilter === "AT_RISK" ? "ALL" : "AT_RISK"),
      active: riskFilter === "AT_RISK",
    },
    {
      label: "Delivered",
      value: stats.deliveredOrders,
      tone: "text-emerald-600",
      border: "border-emerald-200/80",
      onClick: () => handleStageChange(stageFilter === "DELIVERED" ? "ALL" : "DELIVERED"),
      active: stageFilter === "DELIVERED",
    },
    {
      label: "On Hold",
      value: stats.onHoldOrders,
      tone: "text-purple-700",
      border: "border-purple-200/80",
      onClick: () => handleStageChange(stageFilter === "ON_HOLD" ? "ALL" : "ON_HOLD"),
      active: stageFilter === "ON_HOLD",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Operations Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Monitor service deadlines, prioritize daily queues, and manage order stages.
          </p>
        </div>
      </div>

      {/* KPI Summary Grid */}
      <section aria-label="Dashboard summary metrics" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {summaryCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={card.onClick}
            className={cn(
              "rounded-lg border bg-white p-4 text-left shadow-xs transition-all hover:border-indigo-300 cursor-pointer",
              card.border,
              card.active && "ring-2 ring-indigo-600/20 border-indigo-400"
            )}
          >
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className={cn("mt-1.5 text-2xl font-semibold tabular-nums", card.tone)}>
              {card.value}
            </p>
          </button>
        ))}
      </section>

      {/* Part 2: Smart Priority Recommendation Queue */}
      <PriorityQueuePanel data={priorities} loading={false} />

      {/* Orders Table & Filters */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>All Orders</CardTitle>
              <p className="mt-1 text-xs text-slate-500">
                Showing {ordersData.items.length} of {ordersData.total} matching order(s)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={riskFilter === "ALL" && stageFilter === "ALL" ? "default" : "outline"}
                onClick={handleClearFilters}
              >
                All Orders
              </Button>
              <Button
                type="button"
                size="sm"
                variant={riskFilter === "LATE" ? "destructive" : "outline"}
                onClick={() => handleRiskChange(riskFilter === "LATE" ? "ALL" : "LATE")}
              >
                Late ({stats.lateOrders})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={riskFilter === "AT_RISK" ? "warning" : "outline"}
                onClick={() => handleRiskChange(riskFilter === "AT_RISK" ? "ALL" : "AT_RISK")}
              >
                At Risk ({stats.atRiskOrders})
              </Button>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                aria-label="Search by reference or customer name"
                placeholder="Search reference or customer..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <Select
              aria-label="Filter by stage"
              value={stageFilter}
              onChange={(e) => handleStageChange(e.target.value)}
            >
              <option value="ALL">All Stages</option>
              {ORDER_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {STAGE_LABELS[stage]}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Filter by risk status"
              value={riskFilter}
              onChange={(e) => handleRiskChange(e.target.value)}
            >
              <option value="ALL">All Risk Statuses</option>
              <option value="LATE">Late</option>
              <option value="AT_RISK">At Risk</option>
              <option value="ON_TRACK">On Track</option>
              <option value="DELIVERED">Delivered</option>
            </Select>

            <div className="flex items-center gap-2">
              <Select
                aria-label="Sort orders"
                value={sort}
                onChange={(e) => handleSortChange(e.target.value)}
              >
                <option value="dueDate_asc">Due Date (Earliest First)</option>
                <option value="dueDate_desc">Due Date (Latest First)</option>
                <option value="received_asc">Received Date (Oldest First)</option>
                <option value="reference_asc">Reference (A–Z)</option>
              </Select>
              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleClearFilters}
                  title="Clear filters"
                >
                  <RotateCcw className="h-4 w-4" />
                  Clear
                </Button>
              ) : null}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {fetchError ? (
            <div className="m-5 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {fetchError}
            </div>
          ) : loadingOrders ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading orders...</div>
          ) : ordersData.items.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-700">No orders match the current filters.</p>
              <p className="mt-1 text-xs text-slate-500">
                Try clearing your search or selecting a different stage or risk filter.
              </p>
              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={handleClearFilters}
                >
                  Clear Filters
                </Button>
              ) : null}
            </div>
          ) : (
            <>
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Reference</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Service</TableHead>
                      <TableHead>Stage</TableHead>
                      <TableHead>Received</TableHead>
                      <TableHead>Due Date</TableHead>
                      <TableHead>Needed By</TableHead>
                      <TableHead>Risk</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ordersData.items.map((order) => (
                      <TableRow key={order.reference}>
                        <TableCell className="font-mono font-semibold">
                          <Link
                            href={`/orders/${order.reference}`}
                            className="text-indigo-600 hover:underline"
                          >
                            {order.reference}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-slate-900">{order.customerName}</div>
                          <div className="text-xs text-slate-500">{order.email}</div>
                        </TableCell>
                        <TableCell className="text-xs font-medium text-slate-700">
                          {order.serviceLabel}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col items-start gap-1">
                            <StageBadge stage={order.stage} />
                            {order.hasMissingHoldReason ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
                                <AlertTriangle className="h-3 w-3" />
                                Missing hold reason
                              </span>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-slate-600">
                          {formatDisplayDate(order.receivedOn)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs font-medium text-slate-900">
                          {formatDisplayDate(order.dueDate)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-slate-600">
                          {order.neededBy ? formatDisplayDate(order.neededBy) : "—"}
                        </TableCell>
                        <TableCell>
                          <RiskBadge
                            risk={order.risk}
                            workingDaysUntilDue={order.workingDaysUntilDue}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {order.nextStage ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => openActionModal(order, "advance")}
                              >
                                Advance
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Button>
                            ) : null}

                            {order.stage === "ON_HOLD" ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => openActionModal(order, "release")}
                              >
                                <PlayCircle className="h-3.5 w-3.5 text-emerald-600" />
                                Release
                              </Button>
                            ) : order.stage !== "DELIVERED" ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => openActionModal(order, "hold")}
                              >
                                <PauseCircle className="h-3.5 w-3.5 text-purple-600" />
                                Hold
                              </Button>
                            ) : null}

                            <Link
                              href={`/orders/${order.reference}`}
                              className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                              aria-label={`View details for ${order.reference}`}
                            >
                              Details
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile card layout */}
              <div className="divide-y divide-slate-200 md:hidden">
                {ordersData.items.map((order) => (
                  <div key={order.reference} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/orders/${order.reference}`}
                          className="font-mono text-sm font-semibold text-indigo-600 hover:underline"
                        >
                          {order.reference}
                        </Link>
                        <p className="font-medium text-slate-900">{order.customerName}</p>
                        <p className="text-xs text-slate-500">{order.serviceLabel}</p>
                      </div>
                      <RiskBadge
                        risk={order.risk}
                        workingDaysUntilDue={order.workingDaysUntilDue}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <StageBadge stage={order.stage} />
                      <span>Due: {formatDisplayDate(order.dueDate)}</span>
                      {order.neededBy ? (
                        <span>Needed: {formatDisplayDate(order.neededBy)}</span>
                      ) : null}
                    </div>

                    {order.hasMissingHoldReason ? (
                      <p className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Data-quality issue: missing hold reason
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {order.nextStage ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openActionModal(order, "advance")}
                        >
                          Advance
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      ) : null}
                      {order.stage === "ON_HOLD" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openActionModal(order, "release")}
                        >
                          Release
                        </Button>
                      ) : order.stage !== "DELIVERED" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => openActionModal(order, "hold")}
                        >
                          Hold
                        </Button>
                      ) : null}
                      <Link
                        href={`/orders/${order.reference}`}
                        className="ml-auto text-xs font-medium text-indigo-600 hover:underline"
                      >
                        View Details →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>

              {ordersData.totalPages > 1 ? (
                <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
                  <span>
                    Page {ordersData.page} of {ordersData.totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={ordersData.page <= 1}
                      onClick={() => handlePageChange(ordersData.page - 1)}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Previous
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={ordersData.page >= ordersData.totalPages}
                      onClick={() => handlePageChange(ordersData.page + 1)}
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>

      <OrderActionsModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        actionType={modalAction}
        order={selectedOrder}
        onSuccess={() => {
          void refreshAll();
        }}
      />
    </div>
  );
}
