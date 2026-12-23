import { Save, Tag, Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authorization";
import { PageHeader } from "@/components/ui/page-header";
import { ActionForm } from "@/components/ui/action-form";
import { deleteCategory, saveCategory } from "@/lib/actions/product-actions";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";

export default async function CategoriesPage() {
  await requireAdmin();
  const categories = await prisma.category.findMany({ include: { _count: { select: { products: true } } }, orderBy: { name: "asc" } });
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Categories" description="Organise the product catalogue into useful groups." />
      <div className="grid items-start gap-5 md:grid-cols-[1fr_340px]">
        <section className="app-card overflow-hidden">
          {categories.length === 0 ? <EmptyState title="No categories yet" message="Create a category before adding products." /> : (
            <div className="divide-y divide-[#e9eeeb]">{categories.map((category) => (
              <div key={category.id} className="flex flex-wrap items-center gap-4 p-4">
                <span className="rounded-lg bg-[#e9f7f1] p-2.5 text-[#16825d]"><Tag size={16} /></span>
                <div className="min-w-32 flex-1"><p className="text-xs font-bold">{category.name}</p><p className="mt-1 text-[10px] text-[#87948d]">{category._count.products} products</p></div>
                <span className={`status ${category.active ? "status-green" : "status-gray"}`}>{category.active ? "Active" : "Inactive"}</span>
                <details className="relative"><summary className="btn btn-secondary cursor-pointer list-none px-3 py-1.5">Edit</summary><div className="absolute right-0 z-10 mt-2 w-72 rounded-xl border border-[#dfe8e3] bg-white p-4 shadow-xl">
                  <ActionForm action={saveCategory} className="space-y-4">
                    <input type="hidden" name="id" value={category.id} />
                    <Field label="Category name"><input className="field" name="name" defaultValue={category.name} required /></Field>
                    <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" name="active" defaultChecked={category.active} /> Active category</label>
                    <button className="btn btn-primary"><Save size={14} /> Save</button>
                  </ActionForm>
                </div></details>
                <form action={async (formData) => { "use server"; await deleteCategory(formData); }}><input type="hidden" name="id" value={category.id} /><button disabled={category._count.products > 0} title={category._count.products > 0 ? "Reassign products first" : "Delete category"} className="rounded-md p-2 text-[#bd5a5a] hover:bg-red-50"><Trash2 size={14} /></button></form>
              </div>
            ))}</div>
          )}
        </section>
        <aside className="app-card p-5">
          <h2 className="text-sm font-bold">Add category</h2><p className="mb-5 mt-1 text-[10px] text-[#8a968f]">Categories cannot be removed while in use.</p>
          <ActionForm action={saveCategory} className="space-y-4">
            <Field label="Category name"><input className="field" name="name" placeholder="e.g. Snacks" required /></Field>
            <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" name="active" defaultChecked /> Active category</label>
            <button className="btn btn-primary w-full"><Save size={14} /> Create category</button>
          </ActionForm>
        </aside>
      </div>
    </div>
  );
}
