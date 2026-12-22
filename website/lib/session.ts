import 'server-only';
import { cookies } from 'next/headers';
import { SESSION_DAYS } from './accounts';

const secure = process.env.NODE_ENV === 'production';
const NAME = secure ? '__Host-eplate' : 'eplate';
export const readSession = async () => (await cookies()).get(NAME)?.value;
export const writeSession = async (value: string) => { (await cookies()).set(NAME, value, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: SESSION_DAYS * 86400 }); };
export const clearSession = async () => { (await cookies()).set(NAME, '', { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: 0 }); };
