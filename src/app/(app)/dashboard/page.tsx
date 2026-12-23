import Link from "next/link";
import { endOfDay, startOfDay, subDays, format } from "date-fns";
import {
  AlertTriangle, ArrowRight, Banknote, Boxes, CreditCard, Landmark, PackageX,
  ShoppingCart, TrendingUp,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authorization";
import { money } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { DashboardSalesChart } from "@/components/dashboard-sales-chart";
import { EmptyState } from "@/components/ui/empty-state";
import { buildDailySales } from "@/lib/reporting";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  await requireAdmin();
  const from = startOfDay(new Date());
  const to = endOfDay(new Date());
  const chartStart = startOfDay(subDays(new Date(), 6));
  const [todaySales, saleCount, byMethod, products, stock, lowStock, outOfStock, recent, chartSales] =
    await Promise.all([
      prisma.sale.aggregate({ where: { completedAt: { gte: from, lte: to }, status: "COMPLETED" }, _sum: { total: true } }),
      prisma.sale.count({ where: { completedAt: { gte: from, lte: to }, status: "COMPLETED" } }),
      prisma.payment.groupBy({
        by: ["method"],
        where: { createdAt: { gte: from, lte: to }, sale: { status: "COMPLETED" } },
        _sum: { amount: true },
      }),
      prisma.product.count({ where: { active: true } }),
      prisma.product.aggregate({ where: { active: true }, _sum: { stock: true } }),
      prisma.$queryRaw<Array<{ id: string; name: string; sku: string; stock: number; minimumStock: number }>>`
        SELECT id, name, sku, stock, "minimumStock" FROM "Product"
        WHERE active = true AND stock > 0 AND stock <= "minimumStock"
        ORDER BY stock ASC LIMIT 5
      `,
      prisma.product.count({ where: { active: true, stock: 0 } }),
      prisma.sale.findMany({
        orderBy: { completedAt: "desc" },
        take: 6,
        include: { user: { select: { name: true } }, payment: true },
      }),
      prisma.sale.findMany({
        where: { completedAt: { gte: chartStart }, status: "COMPLETED" },
        select: { completedAt: true, total: true },
      }),
    ]);

  const payments = Object.fromEntries(byMethod.map((entry) => [entry.method, Number(entry._sum.amount ?? 0)]));
  const chart = buildDailySales(
    chartSales.map((sale) => ({ ...sale, gst: 0 })),
    new Date(),
    7,
    "EEE",
  ).map((day) => ({ label: day.label, total: day.revenue }));

  const cards = [
    { label: "Today's sales", value: money(Number(todaySales._sum.total ?? 0)), note: `${saleCount} transactions`, icon: TrendingUp, green: true },
    { label: "Cash sales", value: money(payments.CASH ?? 0), note: "Collected today", icon: Banknote },
    { label: "Bank transfer", value: money(payments.BANK_TRANSFER ?? 0), note: "Recorded today", icon: Landmark },
    { label: "EFTPOS", value: money(payments.EFTPOS ?? 0), note: "Recorded today", icon: CreditCard },
  ];

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader title="Dashboard" description="A live overview of today's store activity." actions={<Link href="/pos" className="btn btn-primary"><ShoppingCart size={15} /> New sale</Link>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, note, icon: Icon, green }) => (
          <section key={label} className={green ? "rounded-[14px] bg-[#16936a] p-5 text-white shadow-sm" : "app-card p-5"}>
            <div className="flex items-start justify-between">
              <div>
                <p className={green ? "text-[11px] font-semibold text-white/70" : "text-[11px] font-semibold text-[#7c8b83]"}>{label}</p>
                <p className="mt-3 text-2xl font-bold tracking-[-.03em]">{value}</p>
                <p className={green ? "mt-2 text-[10px] text-white/65" : "mt-2 text-[10px] text-[#97a199]"}>{note}</p>
              </div>
              <span className={green ? "rounded-lg bg-white/12 p-2" : "rounded-lg bg-[#e9f7f1] p-2 text-[#1c986e]"}><Icon size={17} /></span>
            </div>
          </section>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.55fr_.85fr]">
        <section className="app-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div><h2 className="text-sm font-bold">Sales trend</h2><p className="mt-1 text-[10px] text-[#8a968f]">Last 7 days · completed transactions</p></div>
            <span className="status status-green"><TrendingUp size={11} /> Live</span>
          </div>
          <DashboardSalesChart data={chart} />
        </section>
        <section className="app-card p-5">
          <div className="mb-5 flex items-center justify-between">
            <div><h2 className="text-sm font-bold">Inventory health</h2><p className="mt-1 text-[10px] text-[#8a968f]">Active stock snapshot</p></div>
            <Boxes size={18} className="text-[#20a274]" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#f4f7f5] p-4"><p className="text-[10px] font-semibold text-[#7d8b84]">Products</p><p className="mt-2 text-2xl font-bold">{products}</p></div>
            <div className="rounded-xl bg-[#f4f7f5] p-4"><p className="text-[10px] font-semibold text-[#7d8b84]">Stock units</p><p className="mt-2 text-2xl font-bold">{stock._sum.stock ?? 0}</p></div>
            <div className="rounded-xl bg-[#fff7e7] p-4"><p className="flex items-center gap-1 text-[10px] font-semibold text-[#a56f19]"><AlertTriangle size={11} /> Low stock</p><p className="mt-2 text-2xl font-bold text-[#805713]">{lowStock.length}</p></div>
            <div className="rounded-xl bg-[#fff0f0] p-4"><p className="flex items-center gap-1 text-[10px] font-semibold text-[#c54b4b]"><PackageX size={11} /> Out of stock</p><p className="mt-2 text-2xl font-bold text-[#9f3434]">{outOfStock}</p></div>
          </div>
          <Link href="/inventory" className="mt-4 flex items-center justify-between border-t border-[#e9eeeb] pt-4 text-[11px] font-bold text-[#16825d]">Open inventory <ArrowRight size={14} /></Link>
        </section>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.35fr_.65fr]">
        <section className="app-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#e7ece9] p-5">
            <div><h2 className="text-sm font-bold">Recent transactions</h2><p className="mt-1 text-[10px] text-[#8a968f]">Latest store sales and reversals</p></div>
            <Link href="/sales" className="text-[10px] font-bold text-[#16825d]">View all</Link>
          </div>
          {recent.length === 0 ? <EmptyState title="No sales yet" message="Completed transactions will appear here." /> : (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Transaction</th><th>Cashier</th><th>Payment</th><th>Total</th><th>Status</th></tr></thead>
                <tbody>{recent.map((sale) => (
                  <tr key={sale.id}>
                    <td><Link className="font-bold text-[#1c6f55] hover:underline" href={`/sales/${sale.id}`}>{sale.transactionNo}</Link><span className="mt-1 block text-[10px] text-[#8d9993]">{format(sale.completedAt, "d MMM, h:mm a")}</span></td>
                    <td>{sale.user.name}</td>
                    <td>{sale.payment?.method.replace("_", " ").toLowerCase()}</td>
                    <td className="font-bold">{money(Number(sale.total))}</td>
                    <td><span className={`status ${sale.status === "COMPLETED" ? "status-green" : sale.status === "REFUNDED" ? "status-amber" : "status-red"}`}>{sale.status.toLowerCase()}</span></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>
        <section className="app-card overflow-hidden">
          <div className="border-b border-[#e7ece9] p-5"><h2 className="text-sm font-bold">Low stock</h2><p className="mt-1 text-[10px] text-[#8a968f]">Products at or below threshold</p></div>
          {lowStock.length === 0 ? <EmptyState title="Stock is healthy" message="No active products need restocking." /> : (
            <div className="divide-y divide-[#edf1ef]">{lowStock.map((product) => (
              <div key={product.id} className="flex items-center justify-between p-4">
                <div><p className="text-xs font-bold">{product.name}</p><p className="mt-1 text-[9px] text-[#8b9790]">{product.sku}</p></div>
                <span className="status status-amber">{product.stock} left</span>
              </div>
            ))}</div>
          )}
        </section>
      </div>
    </div>
  );
}
