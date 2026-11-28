export function formatDurationMs(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.round(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function formatDurationSeconds(seconds: number): string {
  return formatDurationMs(seconds * 1000);
}

export function formatVersionDuration(estimatedSeconds: number, targetSeconds: number | null): string {
  const estimate = `about ${formatDurationSeconds(estimatedSeconds)}`;
  return targetSeconds ? `${estimate}, target ${formatDurationSeconds(targetSeconds)}` : estimate;
}
