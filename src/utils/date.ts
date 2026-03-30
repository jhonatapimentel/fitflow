/**
 * Returns today's date as YYYY-MM-DD in the **local** timezone.
 * Using toISOString() returns UTC which can be off by a day
 * for users in negative UTC offsets (e.g. Brazil UTC-3).
 */
export function getLocalToday(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
