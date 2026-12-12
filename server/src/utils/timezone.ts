/**
 * Timezone utilities for Wellnex Medical Center
 * Primary business timezone: Asia/Kolkata (IST = UTC+05:30)
 */

const WEEKDAYS_LOWER = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday'
] as const;

const WEEKDAYS_TITLE = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday'
] as const;

export function getTodayDateStringIST(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return formatter.format(now); // YYYY-MM-DD
}

export function getISTClock(now: Date = new Date()): {
  dateStr: string;
  weekdayKey: (typeof WEEKDAYS_LOWER)[number];
  dayName: string;
  hours: number;
  minutes: number;
  totalMinutes: number;
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(now);

  const getPart = (type: string) => parts.find((p) => p.type === type)?.value || '';
  const year = getPart('year');
  const month = getPart('month');
  const day = getPart('day');
  const weekdayLong = getPart('weekday');
  const hours = parseInt(getPart('hour') || '0', 10);
  const minutes = parseInt(getPart('minute') || '0', 10);

  const lower = weekdayLong.toLowerCase();
  const idx = WEEKDAYS_LOWER.indexOf(lower as any);
  const safeIdx = idx >= 0 ? idx : 1;

  return {
    dateStr: `${year}-${month}-${day}`,
    weekdayKey: WEEKDAYS_LOWER[safeIdx],
    dayName: WEEKDAYS_TITLE[safeIdx],
    hours,
    minutes,
    totalMinutes: hours * 60 + minutes
  };
}

export function getDayInfoFromDateString(dateStr: string): {
  weekdayKey: (typeof WEEKDAYS_LOWER)[number];
  dayName: string;
} {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const idx = utcDate.getUTCDay();
  return {
    weekdayKey: WEEKDAYS_LOWER[idx],
    dayName: WEEKDAYS_TITLE[idx]
  };
}

export function normalizeDateString(date: Date | string): string {
  if (typeof date === 'string') {
    const match = date.match(/^\d{4}-\d{2}-\d{2}/);
    if (match) return match[0];
  }
  const d = new Date(date);
  return getTodayDateStringIST(d);
}

export function parseISTDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
}
