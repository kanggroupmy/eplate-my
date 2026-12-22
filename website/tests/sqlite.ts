import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import type { Db, Row } from '../lib/db.ts';
/** The real migrations on a local SQLite database, with D1's rule that a batch is one transaction. */
export function testDb(): Db & { raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:'), folder = new URL('../../apps/data-api/migrations/', import.meta.url);
  for (const file of readdirSync(folder).sort()) raw.exec(readFileSync(new URL(file, folder), 'utf8'));
  return {
    raw,
    async batch(statements) {
      raw.exec('BEGIN');
      try {
        const results = statements.map(({ sql, params = [] }) => raw.prepare(sql).all(...params).map(row => ({ ...row })) as Row[]);
        raw.exec('COMMIT');
        return results;
      } catch (error) { raw.exec('ROLLBACK'); throw error; }
    }
  };
}
