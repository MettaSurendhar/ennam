// Small labels shared by the shell. Numbers as digits, as PRODUCT.md asks.

export function formatMinutes(seconds: number | null): string {
  if (!seconds) return "";
  const minutes = seconds / 60;
  return `${Number.isInteger(minutes) ? minutes : minutes.toFixed(1)} min`;
}

export function updatedLabel(value: string, now = new Date()): string {
  const date = new Date(`${value.replace(" ", "T")}Z`);
  return date.toDateString() === now.toDateString() ? "Updated today" : "Updated earlier";
}
