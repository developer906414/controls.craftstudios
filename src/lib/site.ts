/**
 * Canonical public origin for the site (used to build absolute CDN / API URLs
 * inside payloads shared with the launcher). Prefers explicit configuration,
 * then Vercel system env vars, then local dev.
 */
export function getSiteOrigin(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, '');
  if (explicit) return explicit;
  const productionUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (productionUrl) return `https://${productionUrl.replace(/\/+$/, '')}`;
  const deploymentUrl = process.env.VERCEL_URL?.trim();
  if (deploymentUrl) return `https://${deploymentUrl.replace(/\/+$/, '')}`;
  return 'http://localhost:3000';
}
