/** "1 donation" / "3 donations". Pass an explicit plural for irregulars. */
export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
