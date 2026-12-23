import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, Search } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authorization";
import { money } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { ProductForm } from "@/components/product-form";
import { EmptyState } from "@/components/ui/empty-state";
import { PendingButton } from "@/components/ui/pending-button";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; stock?: string; page?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const take = 20;
  const stockFilter =
    params.stock === "out" ? { stock: 0 } :
    params.stock === "low"
      ? { stock: { gt: 0, lte: prisma.product.fields.minimumStock } }
      : {};
  const where = {
    ...(params.q ? { OR: [{ name: { contains: params.q, mode: "insensitive" as const } }, { sku: { contains: params.q, mode: "insensitive" as const } }, { barcode: { contains: params.q, mode: "insensitive" as const } }] } : {}),
    ...(params.category ? { categoryId: params.category } : {}),
    ...stockFilter,
  };
  const [rawProducts, total, categories] = await Promise.all([
    prisma.product.findMany({ where, include: { category: true }, orderBy: { name: "asc" }, skip: (page - 1) * take, take }),
    prisma.product.count({ where }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
  ]);
  const products = rawProducts.map((product) => ({
    ...product,
    costPrice: product.costPrice.toString(),
    sellingPrice: product.sellingPrice.toString(),
  }));
  const pages = Math.max(1, Math.ceil(total / take));
  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader title="Products" description="Manage your catalogue, prices, stock thresholds and availability." />
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_370px]">
        <section className="min-w-0">
          <form className="mb-4 grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_180px_140px_auto]">
            <span className="field-with-icon"><Search size={15} className="field-icon" aria-hidden="true" /><input className="field" name="q" defaultValue={params.q} placeholder="Search name, SKU or barcode" /></span>
            <select className="field" name="category" defaultValue={params.category}><option value="">All categories</option>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select>
            <select className="field" name="stock" defaultValue={params.stock}><option value="">Any stock</option><option value="low">Low stock</option><option value="out">Out of stock</option></select>
            <PendingButton pendingLabel="Filtering...">Filter</PendingButton>
          </form>
          <section className="app-card overflow-hidden">
            {products.length === 0 ? <EmptyState title="No products found" message="Add your first product or adjust the filters." /> : (
              <div className="table-wrap"><table className="data-table">
                <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th /></tr></thead>
                <tbody>{products.map((product) => (
                  <tr key={product.id}>
                    <td><p className="font-bold">{product.name}</p><p className="mt-1 text-[10px] text-[#89968f]">{product.sku}{product.barcode ? ` · ${product.barcode}` : ""}</p></td>
                    <td>{product.category.name}</td><td className="font-bold">{money(Number(product.sellingPrice))}</td>
                    <td><span className={`status ${product.stock === 0 ? "status-red" : product.stock <= product.minimumStock ? "status-amber" : "status-green"}`}>{product.stock} units</span></td>
                    <td><span className={`status ${product.active ? "status-green" : "status-gray"}`}>{product.active ? "Active" : "Inactive"}</span></td>
                    <td className="text-right"><details className="relative"><summary className="btn btn-secondary cursor-pointer list-none px-3 py-1.5">Edit</summary><div className="absolute right-0 z-20 mt-2 w-[min(90vw,680px)] rounded-xl border border-[#dfe8e3] bg-white p-5 text-left shadow-xl"><ProductForm product={product} categories={categories} /></div></details></td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
            <div className="flex items-center justify-between border-t border-[#e9eeeb] px-4 py-3 text-[11px] text-[#7d8b84]">
              <span>{total} products</span>
              <div className="flex items-center gap-2">
                <Link aria-disabled={page <= 1} className="btn btn-secondary p-2" href={`/products?page=${Math.max(1, page - 1)}`}><ChevronLeft size={14} /></Link>
                <span>Page {page} of {pages}</span>
                <Link aria-disabled={page >= pages} className="btn btn-secondary p-2" href={`/products?page=${Math.min(pages, page + 1)}`}><ChevronRight size={14} /></Link>
              </div>
            </div>
          </section>
        </section>
        <aside className="app-card min-w-0 p-5 xl:sticky xl:top-24">
          <div className="mb-5 flex items-center gap-3"><span className="rounded-lg bg-[#e7f6ef] p-2 text-[#16825d]"><Plus size={17} /></span><div><h2 className="text-sm font-bold">Add product</h2><p className="mt-0.5 text-[10px] text-[#8a968f]">Create a sellable catalogue item.</p></div></div>
          <ProductForm categories={categories} />
        </aside>
      </div>
    </div>
  );
}
