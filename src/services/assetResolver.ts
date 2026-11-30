// Módulo mantido apenas para utilidades de normalização sem dependência de escudos externos.
export function normalizeAssetText(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
