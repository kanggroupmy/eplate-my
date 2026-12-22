export type Value = string | number | null;
export type Row = Record<string, Value>;
export type Statement = { sql: string; params?: Value[] };
/** Runs statements as one transaction and returns the rows of each. */
export interface Db { batch(statements: Statement[]): Promise<Row[][]> }
export class DbError extends Error {}
export const sql = (text: string, ...params: Value[]): Statement => ({ sql: text, params });
export const newId = () => crypto.randomUUID();
export const nowIso = () => new Date().toISOString();
