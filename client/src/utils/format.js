// Shows a count the way a person writes it: 5, 2.5, never 2.5000000000000004.
export function formatNumber(value) {
  return String(Math.round(value * 100) / 100);
}
