import { ShieldCheck, UserCog, UserRoundCheck } from "lucide-react";
import { format } from "date-fns";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authorization";
import { PageHeader } from "@/components/ui/page-header";
import { UserForm } from "@/components/user-form";

export default async function UsersPage() {
  const actor = await requireAdmin();
  const users = await prisma.user.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, name: true, email: true, role: true, active: true, createdAt: true } });
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="User management" description="Control staff accounts and role-based application access." />
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_340px]">
        <section className="app-card overflow-hidden">
          <div className="grid grid-cols-3 border-b border-[#e7ece9] bg-[#fbfcfb]">
            {[{ label: "All users", count: users.length, icon: UserRoundCheck }, { label: "Administrators", count: users.filter((u) => u.role === "ADMIN").length, icon: ShieldCheck }, { label: "Active", count: users.filter((u) => u.active).length, icon: UserCog }].map(({ label, count, icon: Icon }) => <div key={label} className="flex items-center justify-center gap-2 border-r border-[#e7ece9] p-4 last:border-0"><Icon size={14} className="text-[#16825d]" /><span className="text-[10px] text-[#7c8b83]">{label} <b className="ml-1 text-[#294138]">{count}</b></span></div>)}
          </div>
          <div className="divide-y divide-[#e9eeeb]">{users.map((user) => <div key={user.id} className="flex flex-wrap items-center gap-4 p-4"><div className="grid h-9 w-9 place-items-center rounded-full bg-[#e7f6ef] text-[10px] font-bold text-[#16825d]">{user.name.split(" ").map((part) => part[0]).join("").slice(0, 2)}</div><div className="min-w-36 flex-1"><p className="text-xs font-bold">{user.name}{user.id === actor.id && <span className="ml-2 text-[9px] font-semibold text-[#16825d]">You</span>}</p><p className="mt-1 text-[10px] text-[#8a968f]">{user.email}</p></div><span className={`status ${user.role === "ADMIN" ? "status-green" : "status-gray"}`}>{user.role.toLowerCase()}</span><span className={`status ${user.active ? "status-green" : "status-red"}`}>{user.active ? "Active" : "Inactive"}</span><span className="hidden text-[9px] text-[#8d9993] sm:block">{format(user.createdAt, "d MMM yyyy")}</span><details className="relative"><summary className="btn btn-secondary cursor-pointer list-none px-3 py-1.5">Edit</summary><div className="absolute right-0 z-10 mt-2 w-80 rounded-xl border border-[#dfe8e3] bg-white p-5 shadow-xl"><UserForm user={user} /></div></details></div>)}</div>
        </section>
        <aside className="app-card p-5 lg:sticky lg:top-24"><h2 className="text-sm font-bold">Add staff account</h2><p className="mb-5 mt-1 text-[10px] text-[#8a968f]">Registration is restricted to administrators.</p><UserForm /></aside>
      </div>
    </div>
  );
}
