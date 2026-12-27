import { ArrowDownWideNarrow, ArrowUpNarrowWide } from "lucide-react";
export function SortDirection({
  asc,
  onClick,
  label,
}: {
  asc: boolean;
  onClick: () => void;
  label?: string;
}) {
  const Icon = asc ? ArrowUpNarrowWide : ArrowDownWideNarrow;
  return (
    <button
      className="direction sortIcon"
      title={asc ? "升冪" : "降冪"}
      aria-label={label ?? (asc ? "升冪" : "降冪")}
      onClick={onClick}
    >
      <Icon size={20} aria-hidden />
    </button>
  );
}
