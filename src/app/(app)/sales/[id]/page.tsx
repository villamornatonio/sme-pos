import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft, Printer, RotateCcw } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { money } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { ActionForm } from "@/components/ui/action-form";
import { Field } from "@/components/ui/field";
import { reverseSaleAction } from "@/lib/actions/sale-actions";

export default async function SaleDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) throw new Error("Authentication required.");
  const { id } = await params;
  const sale = await prisma.sale.findUnique({
    where: { id, ...(session.user.role === "CASHIER" ? { userId: session.user.id } : {}) },
    include: {
      user: { select: { name: true } },
      items: true,
      payment: true,
      reversals: true,
    },
  });
  if (!sale) notFound();
  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/sales" className="mb-5 inline-flex items-center gap-2 text-xs font-bold text-[#718078]"><ArrowLeft size={14} /> Sales history</Link>
      <PageHeader
        title={sale.transactionNo}
        description={`${format(sale.completedAt, "d MMMM yyyy, h:mm a")} · Processed by ${sale.user.name}`}
        actions={<Link href={`/sales/${sale.id}/receipt`} className="btn btn-primary"><Printer size={15} /> Print receipt</Link>}
      />
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_320px]">
        <section className="app-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#e7ece9] p-5"><h2 className="text-sm font-bold">Items purchased</h2><span className={`status ${sale.status === "COMPLETED" ? "status-green" : sale.status === "REFUNDED" ? "status-amber" : "status-red"}`}>{sale.status.toLowerCase()}</span></div>
          <div className="table-wrap"><table className="data-table">
            <thead><tr><th>Product</th><th>Qty</th><th>Unit price</th><th>GST</th><th>Total</th></tr></thead>
            <tbody>{sale.items.map((item) => <tr key={item.id}><td><p className="font-bold">{item.productName}</p><p className="mt-1 text-[9px] text-[#8d9993]">{item.sku}</p></td><td>{item.quantity}</td><td>{money(Number(item.unitPrice))}</td><td>{money(Number(item.lineGst))}</td><td className="font-bold">{money(Number(item.lineTotal))}</td></tr>)}</tbody>
          </table></div>
          <div className="ml-auto w-full max-w-xs space-y-2 p-5 text-xs">{Number(sale.discountAmount) > 0 && <div className="flex justify-between text-[#9b681d]"><span>Discount ({Number(sale.discountPercent)}%)</span><span>-{money(Number(sale.discountAmount))}</span></div>}<div className="flex justify-between text-[#718078]"><span>Subtotal</span><span>{money(Number(sale.subtotal))}</span></div><div className="flex justify-between text-[#718078]"><span>GST</span><span>{money(Number(sale.gst))}</span></div><div className="flex justify-between border-t border-[#e5ebe8] pt-3 text-base font-bold"><span>Total</span><span>{money(Number(sale.total))}</span></div></div>
        </section>
        <div className="space-y-5">
          <section className="app-card p-5"><h2 className="text-sm font-bold">Payment details</h2><dl className="mt-4 space-y-3 text-xs"><div className="flex justify-between gap-4"><dt className="text-[#809087]">Method</dt><dd className="font-bold capitalize">{sale.payment?.method.replace("_", " ").toLowerCase()}</dd></div><div className="flex justify-between gap-4"><dt className="text-[#809087]">Received</dt><dd className="font-bold">{money(Number(sale.payment?.amountReceived ?? sale.total))}</dd></div><div className="flex justify-between gap-4"><dt className="text-[#809087]">Change</dt><dd className="font-bold">{money(Number(sale.payment?.changeDue ?? 0))}</dd></div>{sale.payment?.bankReference && <div className="border-t border-[#e9eeeb] pt-3"><dt className="text-[#809087]">Bank reference</dt><dd className="mt-1 break-all font-bold">{sale.payment.bankReference}</dd></div>}{sale.notes && <div className="border-t border-[#e9eeeb] pt-3"><dt className="text-[#809087]">Notes</dt><dd className="mt-1 leading-5">{sale.notes}</dd></div>}</dl></section>
          {session.user.role === "ADMIN" && sale.status === "COMPLETED" && <section className="app-card p-5"><div className="mb-4 flex items-center gap-2"><RotateCcw size={16} className="text-[#d17932]" /><h2 className="text-sm font-bold">Reverse transaction</h2></div><ActionForm action={reverseSaleAction} className="space-y-3"><input type="hidden" name="saleId" value={sale.id} /><Field label="Reversal type"><select className="field" name="kind"><option value="REFUNDED">Refund</option><option value="VOIDED">Void</option></select></Field><Field label="Reason"><textarea className="field min-h-20" name="reason" required /></Field><label className="flex items-center gap-2 text-[11px] font-semibold"><input name="returnStock" type="checkbox" defaultChecked /> Return products to inventory</label><button className="btn btn-danger w-full">Confirm reversal</button></ActionForm></section>}
          {sale.reversals.length > 0 && <section className="app-card p-5"><h2 className="text-sm font-bold">Reversal record</h2>{sale.reversals.map((reversal) => <div key={reversal.id} className="mt-3 rounded-lg bg-amber-50 p-3 text-[11px]"><p className="font-bold text-amber-800">{money(Number(reversal.amount))}</p><p className="mt-1 leading-5 text-amber-700">{reversal.reason}</p></div>)}</section>}
        </div>
      </div>
    </div>
  );
}
