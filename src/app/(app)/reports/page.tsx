import Link from "next/link";
import { format, startOfDay, subDays } from "date-fns";
import { ArrowDownToLine, CircleDollarSign, PackageCheck, ReceiptText, TrendingUp } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authorization";
import { PageHeader } from "@/components/ui/page-header";
import { ReportsChart } from "@/components/reports-chart";
import { money } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";
import { buildDailySales } from "@/lib/reporting";
import { PendingButton } from "@/components/ui/pending-button";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  await requireAdmin();
  const params = await searchParams;
  const from = params.from ? new Date(`${params.from}T00:00:00`) : startOfDay(subDays(new Date(), 29));
  const to = params.to ? new Date(`${params.to}T23:59:59`) : new Date();
  const chartFrom = startOfDay(subDays(to, 13));
  const boundedChartFrom = from > chartFrom ? from : chartFrom;
  const [summary, costRows, chartSales, productRows, payments, cashiers, stock] = await Promise.all([
    prisma.sale.aggregate({
      where: { completedAt: { gte: from, lte: to }, status: "COMPLETED" },
      _sum: { total: true, gst: true },
      _count: { id: true },
    }),
    prisma.$queryRaw<Array<{ cost: string }>>`
      SELECT COALESCE(SUM(items."unitCost" * items.quantity), 0)::text AS cost
      FROM "SaleItem" items
      INNER JOIN "Sale" sales ON sales.id = items."saleId"
      WHERE sales."completedAt" >= ${from}
        AND sales."completedAt" <= ${to}
        AND sales.status = 'COMPLETED'
    `,
    prisma.sale.findMany({
      where: { completedAt: { gte: boundedChartFrom, lte: to }, status: "COMPLETED" },
      select: { completedAt: true, total: true, gst: true },
    }),
    prisma.saleItem.groupBy({ by: ["productId", "productName"], where: { sale: { completedAt: { gte: from, lte: to }, status: "COMPLETED" } }, _sum: { quantity: true, lineTotal: true }, orderBy: { _sum: { lineTotal: "desc" } }, take: 10 }),
    prisma.payment.groupBy({ by: ["method"], where: { sale: { completedAt: { gte: from, lte: to }, status: "COMPLETED" } }, _sum: { amount: true }, _count: { id: true } }),
    prisma.sale.groupBy({ by: ["userId"], where: { completedAt: { gte: from, lte: to }, status: "COMPLETED" }, _sum: { total: true }, _count: { id: true } }),
    prisma.product.aggregate({ _sum: { stock: true, costPrice: true }, _count: { id: true } }),
  ]);
  const userIds = cashiers.map((row) => row.userId);
  const users = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } });
  const usersById = new Map(users.map((user) => [user.id, user.name]));
  const revenue = Number(summary._sum.total ?? 0);
  const gst = Number(summary._sum.gst ?? 0);
  const cost = Number(costRows[0]?.cost ?? 0);
  const profit = revenue - gst - cost;
  const days = buildDailySales(chartSales, to);
  const range = `from=${format(from, "yyyy-MM-dd")}&to=${format(to, "yyyy-MM-dd")}`;
  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader title="Reports" description="Sales, tax, payment and product performance using completed transactions." actions={<Link href={`/api/reports/sales.csv?${range}`} className="btn btn-secondary"><ArrowDownToLine size={14} /> Export CSV</Link>} />
      <form className="mb-4 flex flex-wrap items-end gap-2">
        <label><span className="field-label">From</span><input className="field" type="date" name="from" defaultValue={format(from, "yyyy-MM-dd")} /></label>
        <label><span className="field-label">To</span><input className="field" type="date" name="to" defaultValue={format(to, "yyyy-MM-dd")} /></label>
        <PendingButton pendingLabel="Updating...">Update report</PendingButton>
      </form>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[{ label: "Sales revenue", value: revenue, icon: CircleDollarSign, note: `${summary._count.id} transactions` }, { label: "GST collected", value: gst, icon: ReceiptText, note: "Recorded sale snapshots" }, { label: "Estimated gross profit", value: profit, icon: TrendingUp, note: "Revenue less GST and cost" }, { label: "Stock on hand", value: stock._sum.stock ?? 0, icon: PackageCheck, note: `${stock._count.id} products`, plain: true }].map(({ label, value, icon: Icon, note, plain }) => <section className="app-card p-5" key={label}><div className="flex items-start justify-between"><div><p className="text-[11px] font-semibold text-[#7c8b83]">{label}</p><p className="mt-2 text-2xl font-bold">{plain ? value : money(value)}</p><p className="mt-2 text-[10px] text-[#929e97]">{note}</p></div><span className="rounded-lg bg-[#e9f7f1] p-2 text-[#16825d]"><Icon size={17} /></span></div></section>)}
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.4fr_.6fr]">
        <section className="app-card p-5"><h2 className="text-sm font-bold">Daily sales</h2><p className="mb-4 mt-1 text-[10px] text-[#8a968f]">Last 14 days in the selected range</p><ReportsChart data={days} /></section>
        <section className="app-card overflow-hidden"><div className="border-b border-[#e7ece9] p-5"><h2 className="text-sm font-bold">Payment methods</h2><p className="mt-1 text-[10px] text-[#8a968f]">Completed sales breakdown</p></div><div className="divide-y divide-[#edf1ef]">{payments.map((payment) => <div className="flex items-center justify-between p-4" key={payment.method}><div><p className="text-xs font-bold capitalize">{payment.method.replace("_", " ").toLowerCase()}</p><p className="mt-1 text-[9px] text-[#8a968f]">{payment._count.id} transactions</p></div><p className="text-sm font-bold">{money(Number(payment._sum.amount ?? 0))}</p></div>)}{payments.length === 0 && <EmptyState />}</div></section>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="app-card overflow-hidden"><div className="border-b border-[#e7ece9] p-5"><h2 className="text-sm font-bold">Best-selling products</h2></div>{productRows.length === 0 ? <EmptyState /> : <div className="table-wrap"><table className="data-table"><thead><tr><th>Product</th><th>Quantity</th><th>Revenue</th></tr></thead><tbody>{productRows.map((row) => <tr key={row.productId}><td className="font-bold">{row.productName}</td><td>{row._sum.quantity}</td><td className="font-bold">{money(Number(row._sum.lineTotal ?? 0))}</td></tr>)}</tbody></table></div>}</section>
        <section className="app-card overflow-hidden"><div className="border-b border-[#e7ece9] p-5"><h2 className="text-sm font-bold">Sales by cashier</h2></div>{cashiers.length === 0 ? <EmptyState /> : <div className="table-wrap"><table className="data-table"><thead><tr><th>Cashier</th><th>Transactions</th><th>Revenue</th></tr></thead><tbody>{cashiers.map((row) => <tr key={row.userId}><td className="font-bold">{usersById.get(row.userId) ?? "Former user"}</td><td>{row._count.id}</td><td className="font-bold">{money(Number(row._sum.total ?? 0))}</td></tr>)}</tbody></table></div>}</section>
      </div>
    </div>
  );
}
