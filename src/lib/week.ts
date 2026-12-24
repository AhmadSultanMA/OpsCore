export const WIB_TIMEZONE = "Asia/Jakarta";
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export interface WibDateParts {
  year: number;
  month: number;
  day: number;
  dateString: string;
}

export interface WibWeekInfo {
  activityDate: Date;
  dateString: string;
  weekKey: string;
  isoYear: number;
  isoWeek: number;
  periodMonth: string;
  periodLabel: string;
  weekStartDate: Date;
  weekEndDate: Date;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function assertValidCalendarDate(year: number, month: number, day: number): void {
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() + 1 !== month ||
    probe.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar date: ${year}-${pad2(month)}-${pad2(day)}`);
  }
}

/**
 * Extracts deterministic calendar date parts in Asia/Jakarta (WIB, UTC+7).
 * Plain YYYY-MM-DD strings are interpreted directly as WIB calendar dates.
 */
export function toWibDateParts(input: Date | string = new Date()): WibDateParts {
  if (typeof input === "string") {
    const trimmed = input.trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      assertValidCalendarDate(year, month, day);
      return {
        year,
        month,
        day,
        dateString: `${year}-${pad2(month)}-${pad2(day)}`,
      };
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Invalid date input: ${input}`);
    }
    return toWibDateParts(parsed);
  }

  if (Number.isNaN(input.getTime())) {
    throw new Error("Invalid Date object");
  }

  // Shift UTC instant by +07:00 so UTC getters read WIB wall-clock calendar day
  const wibShifted = new Date(input.getTime() + WIB_OFFSET_MS);
  const year = wibShifted.getUTCFullYear();
  const month = wibShifted.getUTCMonth() + 1;
  const day = wibShifted.getUTCDate();

  return {
    year,
    month,
    day,
    dateString: `${year}-${pad2(month)}-${pad2(day)}`,
  };
}

/**
 * Normalizes any Date or date string to 00:00:00.000Z of its WIB calendar date
 * (07:00 WIB on that same day), ensuring idempotency across both WIB and ISO date slicing.
 */
export function normalizeWibDate(input: Date | string = new Date()): Date {
  const { year, month, day } = toWibDateParts(input);
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
}

export function formatWibDate(input: Date | string = new Date()): string {
  return toWibDateParts(input).dateString;
}

/**
 * Computes ISO-8601 week metadata (Monday–Sunday) anchored to Asia/Jakarta.
 */
export function getWibWeekInfo(input: Date | string = new Date()): WibWeekInfo {
  const { year, month, day, dateString } = toWibDateParts(input);
  const activityDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));

  const isoDay = activityDate.getUTCDay() || 7; // Monday = 1 .. Sunday = 7
  const weekStartDate = new Date(Date.UTC(year, month - 1, day - (isoDay - 1)));
  const weekEndDate = new Date(Date.UTC(year, month - 1, day + (7 - isoDay)));
  const thursday = new Date(Date.UTC(year, month - 1, day + (4 - isoDay)));

  const isoYear = thursday.getUTCFullYear();
  const jan1 = new Date(Date.UTC(isoYear, 0, 1));
  const isoWeek = Math.ceil(((thursday.getTime() - jan1.getTime()) / DAY_MS + 1) / 7);

  const weekKey = `${isoYear}-W${pad2(isoWeek)}`;
  const periodMonth = `${year}-${pad2(month)}`;
  const thursdayMonthName = MONTH_NAMES[thursday.getUTCMonth()];
  const periodLabel = `${thursdayMonthName} ${isoYear} - Week ${pad2(isoWeek)}`;

  return {
    activityDate,
    dateString,
    weekKey,
    isoYear,
    isoWeek,
    periodMonth,
    periodLabel,
    weekStartDate,
    weekEndDate,
  };
}

/**
 * Derives Monday–Sunday week bounds and periodLabel from an ISO weekKey (YYYY-Www).
 */
export function getWeekInfoFromWeekKey(weekKey: string): Omit<WibWeekInfo, "activityDate" | "dateString"> {
  const match = /^(\d{4})-W(0[1-9]|[1-4]\d|5[0-3])$/.exec(weekKey.trim());
  if (!match) {
    throw new Error(`Invalid weekKey format: ${weekKey} (expected YYYY-Www)`);
  }

  const isoYear = Number(match[1]);
  const isoWeek = Number(match[2]);

  // Jan 4 is always in ISO Week 1
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4IsoDay = jan4.getUTCDay() || 7;
  const week1Monday = new Date(Date.UTC(isoYear, 0, 4 - (jan4IsoDay - 1)));
  const targetMonday = new Date(week1Monday.getTime() + (isoWeek - 1) * 7 * DAY_MS);

  const info = getWibWeekInfo(targetMonday);
  if (info.weekKey !== `${isoYear}-W${pad2(isoWeek)}`) {
    throw new Error(`ISO year ${isoYear} does not have week ${pad2(isoWeek)}`);
  }

  const thursday = new Date(targetMonday.getTime() + 3 * DAY_MS);
  const periodMonth = `${thursday.getUTCFullYear()}-${pad2(thursday.getUTCMonth() + 1)}`;

  return {
    weekKey: info.weekKey,
    isoYear: info.isoYear,
    isoWeek: info.isoWeek,
    periodMonth,
    periodLabel: info.periodLabel,
    weekStartDate: info.weekStartDate,
    weekEndDate: info.weekEndDate,
  };
}
