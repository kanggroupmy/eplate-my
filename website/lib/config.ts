/** Lists what still stops online orders from working. Names only, never values. */
export function configurationIssues(env: Record<string, string | undefined> = process.env): string[] {
  const required = ['NEXT_PUBLIC_SITE_URL', 'APP_URL', 'DATA_API_URL', 'DATA_API_SECRET', 'RATE_LIMIT_SECRET', 'CRON_SECRET', 'TOYYIBPAY_SECRET_KEY', 'TOYYIBPAY_CATEGORY_CODE', 'RESEND_API_KEY', 'EMAIL_FROM', 'STAFF_ALERT_EMAIL'];
  const issues = required.filter(key => !env[key]).map(key => `Missing ${key}`);
  for (const key of ['NEXT_PUBLIC_SITE_URL', 'APP_URL', 'DATA_API_URL']) {
    try { if (new URL(env[key] || '').protocol !== 'https:') issues.push(`HTTPS required for ${key}`); } catch { issues.push(`Invalid ${key}`); }
  }
  for (const key of ['DATA_API_SECRET', 'RATE_LIMIT_SECRET', 'CRON_SECRET']) if ((env[key] || '').length < 32) issues.push(`${key} must contain at least 32 characters`);
  if (env.APP_URL !== env.NEXT_PUBLIC_SITE_URL) issues.push('APP_URL and NEXT_PUBLIC_SITE_URL must match');
  const production = env.NODE_ENV === 'production' || env.VERCEL_ENV === 'production';
  if (production && ['fake', 'sandbox'].includes(env.PAYMENT_PROVIDER_MODE || 'live')) issues.push('Live payments required in production');
  if (production && env.EMAIL_PROVIDER_MODE === 'fake') issues.push('Live email required in production');
  return issues;
}
