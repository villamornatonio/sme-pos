import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Home() {
  redirect((await auth())?.user ? "/dashboard" : "/login");
}
