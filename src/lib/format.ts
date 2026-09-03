/** "1 donation" / "3 donations". Pass an explicit plural for irregulars. */
export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** Integer cents -> "$1,234.50". */
export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

/** Basis points -> a human percent string: 1000 -> "10%", 1050 -> "10.5%". */
export function formatBpsPercent(bps: number): string {
  return `${Number((bps / 100).toFixed(2))}%`;
}
