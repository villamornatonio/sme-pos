import Link from "next/link";
import { format } from "date-fns";
import { Eye, Search } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { money } from "@/lib/utils";
import { PendingButton } from "@/components/ui/pending-button";

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ q?: string; method?: string; status?: string; from?: string; to?: string; cashier?: string }> }) {
  const session = await auth();
  if (!session?.user) throw new Error("Authentication required.");
  const params = await searchParams;
  const from = params.from ? new Date(`${params.from}T00:00:00`) : undefined;
  const to = params.to ? new Date(`${params.to}T23:59:59`) : undefined;
  const where = {
    ...(session.user.role === "CASHIER" ? { userId: session.user.id } : {}),
    ...(params.q ? { transactionNo: { contains: params.q, mode: "insensitive" as const } } : {}),
    ...(params.status ? { status: params.status as "COMPLETED" | "REFUNDED" | "VOIDED" } : {}),
    ...(params.cashier && session.user.role === "ADMIN" ? { userId: params.cashier } : {}),
    ...(from || to ? { completedAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
    ...(params.method ? { payment: { method: params.method as "CASH" | "BANK_TRANSFER" | "EFTPOS" } } : {}),
  };
  const [sales, cashiers] = await Promise.all([
    prisma.sale.findMany({
      where,
      select: {
        id: true,
        transactionNo: true,
        completedAt: true,
        status: true,
        gst: true,
        total: true,
        user: { select: { name: true } },
        payment: { select: { method: true } },
      },
      orderBy: { completedAt: "desc" },
      take: 100,
    }),
    session.user.role === "ADMIN" ? prisma.user.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : Promise.resolve([]),
  ]);
  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader title="Sales history" description="Search, review and reprint immutable transaction records." />
      <form className="app-card mb-4 grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <span className="field-with-icon sm:col-span-2"><Search size={15} className="field-icon" aria-hidden="true" /><input className="field" name="q" defaultValue={params.q} placeholder="Transaction number" /></span>
        <input className="field" type="date" name="from" defaultValue={params.from} aria-label="From date" />
        <input className="field" type="date" name="to" defaultValue={params.to} aria-label="To date" />
        <select className="field" name="method" defaultValue={params.method}><option value="">All payments</option><option value="CASH">Cash</option><option value="BANK_TRANSFER">Bank transfer</option><option value="EFTPOS">EFTPOS</option></select>
        <select className="field" name="status" defaultValue={params.status}><option value="">All statuses</option><option value="COMPLETED">Completed</option><option value="REFUNDED">Refunded</option><option value="VOIDED">Voided</option></select>
        {session.user.role === "ADMIN" && <select className="field sm:col-span-2" name="cashier" defaultValue={params.cashier}><option value="">All cashiers</option>{cashiers.map((cashier) => <option key={cashier.id} value={cashier.id}>{cashier.name}</option>)}</select>}
        <PendingButton pendingLabel="Filtering...">Apply filters</PendingButton>
      </form>
      <section className="app-card overflow-hidden">
        {sales.length === 0 ? <EmptyState title="No transactions found" message="Completed checkout records will appear here." /> : <div className="table-wrap"><table className="data-table">
          <thead><tr><th>Transaction</th><th>Date</th><th>Cashier</th><th>Payment</th><th>GST</th><th>Total</th><th>Status</th><th /></tr></thead>
          <tbody>{sales.map((sale) => <tr key={sale.id}>
            <td className="font-bold">{sale.transactionNo}</td><td>{format(sale.completedAt, "d MMM yyyy, h:mm a")}</td><td>{sale.user.name}</td><td className="capitalize">{sale.payment?.method.replace("_", " ").toLowerCase()}</td><td>{money(Number(sale.gst))}</td><td className="font-bold">{money(Number(sale.total))}</td><td><span className={`status ${sale.status === "COMPLETED" ? "status-green" : sale.status === "REFUNDED" ? "status-amber" : "status-red"}`}>{sale.status.toLowerCase()}</span></td><td><Link href={`/sales/${sale.id}`} className="btn btn-secondary px-2.5 py-1.5" aria-label={`View ${sale.transactionNo}`}><Eye size={13} /></Link></td>
          </tr>)}</tbody>
        </table></div>}
      </section>
    </div>
  );
}
