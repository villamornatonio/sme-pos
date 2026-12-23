"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { money } from "@/lib/utils";

export function ReportsChart({ data }: { data: { label: string; revenue: number; gst: number; profit: number }[] }) {
  return <div className="h-64 w-full"><ResponsiveContainer><BarChart data={data}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8eeeb" /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#819087" }} /><YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#819087" }} /><Tooltip formatter={(value) => money(Number(value))} contentStyle={{ borderRadius: 10, borderColor: "#e0e8e4", fontSize: 12 }} /><Bar dataKey="revenue" fill="#20a274" radius={[4, 4, 0, 0]} /><Bar dataKey="gst" fill="#a8dcca" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>;
}
