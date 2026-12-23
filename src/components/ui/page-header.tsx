export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-[22px] font-bold tracking-[-0.03em] text-[#17362c]">{title}</h1>
        {description && <p className="mt-1 text-[13px] text-[#74857d]">{description}</p>}
      </div>
      {actions}
    </div>
  );
}
