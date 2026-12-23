import { format } from "date-fns";
import { AlertTriangle, ArrowDownUp, Boxes, Download, FileSpreadsheet, PackageCheck, PackageMinus, PackageX, Upload } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authorization";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { ActionForm } from "@/components/ui/action-form";
import { Field } from "@/components/ui/field";
import { adjustInventory, bulkRestockInventory } from "@/lib/actions/inventory-actions";

export default async function InventoryPage() {
  await requireAdmin();
  const [products, movements, totals] = await Promise.all([
    prisma.product.findMany({
      where: { active: true },
      select: { id: true, name: true, stock: true, minimumStock: true },
      orderBy: [{ stock: "asc" }, { name: "asc" }],
    }),
    prisma.stockMovement.findMany({
      select: {
        id: true,
        occurredAt: true,
        type: true,
        quantity: true,
        previousStock: true,
        newStock: true,
        reason: true,
        product: { select: { name: true } },
        user: { select: { name: true } },
      },
      orderBy: { occurredAt: "desc" },
      take: 50,
    }),
    prisma.product.aggregate({ _sum: { stock: true }, _count: { id: true } }),
  ]);
  const lowStock = products.filter((product) => product.stock > 0 && product.stock <= product.minimumStock).length;
  const outStock = products.filter((product) => product.stock === 0).length;
  const summary = [
    { label: "Active products", value: totals._count.id, icon: Boxes, style: "green" },
    { label: "Stock units", value: totals._sum.stock ?? 0, icon: PackageCheck, style: "green" },
    { label: "Low stock", value: lowStock, icon: AlertTriangle, style: "amber" },
    { label: "Out of stock", value: outStock, icon: PackageX, style: "red" },
  ];
  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader title="Inventory" description="Receive goods, correct stock and review a permanent movement ledger." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summary.map(({ label, value, icon: Icon, style }) => <div className="app-card flex items-center justify-between p-5" key={label}><div><p className="text-[11px] font-semibold text-[#7b8982]">{label}</p><p className="mt-2 text-2xl font-bold">{value}</p></div><span className={`rounded-xl p-3 ${style === "red" ? "bg-red-50 text-red-500" : style === "amber" ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600"}`}><Icon size={19} /></span></div>)}
      </div>
      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[1fr_370px]">
        <section className="app-card overflow-hidden">
          <div className="border-b border-[#e7ece9] p-5"><h2 className="text-sm font-bold">Stock movement history</h2><p className="mt-1 text-[10px] text-[#8a968f]">The latest 50 auditable changes across all products.</p></div>
          {movements.length === 0 ? <EmptyState title="No stock movements" message="Receiving and adjustments will be recorded here." /> : <div className="table-wrap"><table className="data-table">
            <thead><tr><th>Date</th><th>Product</th><th>Type</th><th>Change</th><th>Before / after</th><th>User</th></tr></thead>
            <tbody>{movements.map((movement) => <tr key={movement.id}>
              <td><span className="whitespace-nowrap">{format(movement.occurredAt, "d MMM, h:mm a")}</span></td>
              <td><p className="font-bold">{movement.product.name}</p><p className="mt-1 text-[9px] text-[#8a968f]">{movement.reason}</p></td>
              <td><span className="status status-gray">{movement.type.toLowerCase().replace("_", " ")}</span></td>
              <td className={`font-bold ${movement.quantity > 0 ? "text-emerald-600" : "text-red-500"}`}>{movement.quantity > 0 ? "+" : ""}{movement.quantity}</td>
              <td>{movement.previousStock} → {movement.newStock}</td><td>{movement.user.name}</td>
            </tr>)}</tbody>
          </table></div>}
        </section>
        <aside className="app-card p-5 xl:sticky xl:top-24">
          <div className="mb-5 flex items-center gap-3"><span className="rounded-lg bg-[#e7f6ef] p-2 text-[#16825d]"><ArrowDownUp size={17} /></span><div><h2 className="text-sm font-bold">Stock operation</h2><p className="mt-0.5 text-[10px] text-[#8a968f]">Receiving, returns and adjustments.</p></div></div>
          <ActionForm action={adjustInventory} className="space-y-4">
            <Field label="Product"><select className="field" name="productId" required><option value="">Choose product</option>{products.map((product) => <option value={product.id} key={product.id}>{product.name} · {product.stock} in stock</option>)}</select></Field>
            <Field label="Movement type"><select className="field" name="type" required defaultValue="RECEIPT"><option value="RECEIPT">Stock received</option><option value="RETURN">Customer return</option><option value="DAMAGE">Damaged goods</option><option value="LOSS">Lost / missing</option><option value="ADJUSTMENT">Manual adjustment</option></select></Field>
            <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2"><Field label="Quantity"><input className="field" name="quantity" type="number" min="1" step="1" required /></Field><Field label="Cost / unit"><input className="field" name="unitCost" type="number" min="0" step="0.01" /></Field></div>
            <Field label="Supplier"><input className="field" name="supplier" placeholder="Optional" /></Field>
            <Field label="Reason / reference"><input className="field" name="reason" required placeholder="Reason or receiving reference" /></Field>
            <button className="btn btn-primary w-full"><PackageMinus size={14} /> Record stock operation</button>
          </ActionForm>
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#e5ebe8]" />
            <span className="text-[9px] font-bold uppercase tracking-[.12em] text-[#95a29b]">or bulk restock</span>
            <div className="h-px flex-1 bg-[#e5ebe8]" />
          </div>
          <div className="rounded-xl border border-[#dce8e2] bg-[#f7fbf9] p-4">
            <div className="mb-3 flex items-center gap-3">
              <span className="rounded-lg bg-[#e3f5ec] p-2 text-[#16825d]"><FileSpreadsheet size={17} /></span>
              <div><h3 className="text-xs font-bold">Excel bulk restock</h3><p className="mt-0.5 text-[9px] leading-4 text-[#829088]">Import up to 500 stock receipts in one upload.</p></div>
            </div>
            <a href="/api/inventory/restock-template" download className="btn btn-secondary mb-3 w-full py-2 text-[10px]"><Download size={13} /> Download Excel template</a>
            <ActionForm action={bulkRestockInventory} className="space-y-3">
              <label className="block rounded-lg border border-dashed border-[#b8cfc4] bg-white p-3 text-center">
                <input type="file" name="file" required accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="block w-full cursor-pointer text-[10px] text-[#718078] file:mr-3 file:rounded-md file:border-0 file:bg-[#e7f6ef] file:px-2.5 file:py-1.5 file:text-[9px] file:font-bold file:text-[#16825d]" />
                <span className="mt-2 block text-[9px] leading-4 text-[#89968f]">Keep the Restock sheet and column headings unchanged. Maximum file size: 5 MB.</span>
              </label>
              <button className="btn btn-primary w-full py-2 text-[11px]"><Upload size={13} /> Upload and restock</button>
            </ActionForm>
          </div>
        </aside>
      </div>
    </div>
  );
}
