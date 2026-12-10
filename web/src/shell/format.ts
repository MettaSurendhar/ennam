// When a talk was last changed, in the speaker's words.
export function updatedLabel(value: string, now = new Date()): string {
  const date = new Date(`${value.replace(" ", "T")}Z`);
  return date.toDateString() === now.toDateString() ? "Updated today" : "Updated earlier";
}
