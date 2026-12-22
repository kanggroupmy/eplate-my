import 'server-only';
import { resolve4, resolveMx } from 'node:dns/promises';

const missing = (error: unknown) => ['ENOTFOUND', 'ENODATA'].includes(String((error as { code?: string }).code));
/** False only when the internet says the domain cannot receive email. A slow or failed lookup never stops an order. */
export async function canReceiveEmail(email: string): Promise<boolean> {
  if (process.env.EMAIL_PROVIDER_MODE === 'fake') return true;
  const domain = email.slice(email.lastIndexOf('@') + 1);
  const look = async () => {
    try { return (await resolveMx(domain)).some(({ exchange }) => exchange); }
    catch (error) { if (!missing(error)) return true; }
    // Without a mail record, mail goes to the address of the domain itself.
    try { return (await resolve4(domain)).length > 0; } catch (error) { return !missing(error); }
  };
  return Promise.race([look(), new Promise<boolean>((resolve) => setTimeout(resolve, 2500, true))]);
}
