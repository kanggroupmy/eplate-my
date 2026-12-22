import { NextResponse } from 'next/server';
import { configurationIssues } from '@/lib/config';
import { getDb } from '@/lib/dataApi';
import { sql } from '@/lib/db';
export const dynamic = 'force-dynamic';
export async function GET() {
  try {
    const db = getDb();
    if (configurationIssues().length || !db) throw new Error('configuration');
    await db.batch([sql('SELECT 1 FROM notification_outbox LIMIT 1')]);
    return NextResponse.json({ status: 'ready' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ status: 'unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
