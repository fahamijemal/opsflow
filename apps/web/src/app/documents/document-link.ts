export function formatDocumentLink(
  type: string | null,
  id: string | null,
): string {
  if (!type || !id) return '—';
  return `${type} · ${id}`;
}
