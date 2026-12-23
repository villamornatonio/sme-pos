import { format, startOfDay, subDays } from "date-fns";

export type DailySale = {
  completedAt: Date;
  total: unknown;
  gst: unknown;
};

export function buildDailySales(
  sales: DailySale[],
  to: Date,
  dayCount = 14,
  labelFormat = "d MMM",
) {
  const days = Array.from({ length: dayCount }, (_, index) => subDays(to, dayCount - 1 - index));
  const totals = new Map(
    days.map((day) => [
      format(startOfDay(day), "yyyy-MM-dd"),
      { label: format(day, labelFormat), revenue: 0, gst: 0, profit: 0 },
    ]),
  );

  for (const sale of sales) {
    const bucket = totals.get(format(sale.completedAt, "yyyy-MM-dd"));
    if (!bucket) continue;
    bucket.revenue += Number(sale.total);
    bucket.gst += Number(sale.gst);
  }

  return [...totals.values()];
}
