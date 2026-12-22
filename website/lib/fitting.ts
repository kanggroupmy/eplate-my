import { newId, sql } from './db.ts';

/** The workshop's usual fitting times, in Malaysia time. `last` is when the last fitting starts. Days: 0 is Sunday. */
const HOURS: Record<number, { first: string; last: string }> = {
  1: { first: '09:00', last: '17:00' }, 2: { first: '09:00', last: '17:00' }, 3: { first: '09:00', last: '17:00' }, 4: { first: '09:00', last: '17:00' }, 5: { first: '09:00', last: '17:00' },
  6: { first: '09:00', last: '12:00' }
};
const MINUTES = 30, CARS = 1, DAYS_AHEAD = 21;

const DAY = 86400000, MALAYSIA = 8 * 3600000;
/** The Malaysian date of a moment, as 2026-12-31. */
export const malaysiaDate = (time: number) => new Date(time + MALAYSIA).toISOString().slice(0, 10);
/** 10 am Malaysia time, this many days from today. */
export const morningIn = (days: number) => new Date(`${malaysiaDate(Date.now() + days * DAY)}T10:00:00+08:00`).toISOString();
export function usualTimes(now = Date.now()): string[] {
  const times: string[] = [];
  for (let day = 0; day < DAYS_AHEAD; day++) {
    const date = malaysiaDate(now + day * DAY), hours = HOURS[new Date(`${date}T00:00:00Z`).getUTCDay()];
    if (!hours) continue;
    const last = Date.parse(`${date}T${hours.last}:00+08:00`);
    for (let time = Date.parse(`${date}T${hours.first}:00+08:00`); time <= last; time += MINUTES * 60000) if (time > now) times.push(new Date(time).toISOString());
  }
  return times;
}
/** Adds the usual times that are not there yet. A time staff closed stays closed. */
export const openUsualTimes = () => sql("INSERT INTO appointment_slots(id,starts_at,capacity) SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),? FROM json_each(?) WHERE true ON CONFLICT(starts_at) DO NOTHING", CARS, JSON.stringify(usualTimes().map(time => [newId(), time])));
