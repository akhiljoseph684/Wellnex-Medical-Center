import {
  DAYS_OF_WEEK,
  DayOfWeek,
  WeeklyConsultationSchedule,
  WeeklyOperatingHours
} from '../models/models';

export const DAY_LABELS: Record<DayOfWeek, string> = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday'
};

export type BusinessOpenState = 'OPEN' | 'OPENS_TODAY' | 'CLOSED' | 'CLOSED_TODAY' | 'UNKNOWN';

export interface BusinessStatusResult {
  state: BusinessOpenState;
  statusText: string;
  nextOpenText: string | null;
  todayHoursText: string;
  dayName: string;
  isOpenNow: boolean;
}

export function formatTime12h(hhmm: string): string {
  if (!hhmm || !hhmm.includes(':')) return hhmm || '';
  const [hStr, mStr] = hhmm.split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

function isValidHHmm(val?: string): boolean {
  return Boolean(val && /^([01]\d|2[0-3]):([0-5]\d)$/.test(val));
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function getISTClock(now: Date = new Date()): {
  dayKey: DayOfWeek;
  dayName: string;
  totalMinutes: number;
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(now);

  const weekday = (parts.find((p) => p.type === 'weekday')?.value || 'Monday').toLowerCase();
  const hours = parseInt(parts.find((p) => p.type === 'hour')?.value || '0', 10);
  const minutes = parseInt(parts.find((p) => p.type === 'minute')?.value || '0', 10);

  const dayKey = (DAYS_OF_WEEK.includes(weekday as DayOfWeek) ? weekday : 'monday') as DayOfWeek;
  return {
    dayKey,
    dayName: DAY_LABELS[dayKey],
    totalMinutes: hours * 60 + minutes
  };
}

export function getTodayDayKeyIST(now: Date = new Date()): DayOfWeek {
  return getISTClock(now).dayKey;
}

function findNextOpeningLabel(hours: WeeklyOperatingHours, fromDayKey: DayOfWeek): string | null {
  const startIdx = DAYS_OF_WEEK.indexOf(fromDayKey);
  if (startIdx === -1) return null;

  for (let offset = 1; offset <= 7; offset++) {
    const candidateKey = DAYS_OF_WEEK[(startIdx + offset) % 7];
    const entry = hours[candidateKey];
    if (entry?.isOpen && isValidHHmm(entry.startTime)) {
      return `Opens ${DAY_LABELS[candidateKey]} at ${formatTime12h(entry.startTime)}`;
    }
  }
  return null;
}

/**
 * Evaluates live Medical Center Open/Closed status in Asia/Kolkata (exclusive closing boundary).
 */
export function computeBusinessStatus(
  hours?: WeeklyOperatingHours | null,
  now: Date = new Date()
): BusinessStatusResult {
  const clock = getISTClock(now);

  if (!hours) {
    return {
      state: 'UNKNOWN',
      statusText: 'Hours Unavailable',
      nextOpenText: null,
      todayHoursText: 'Hours Unavailable',
      dayName: clock.dayName,
      isOpenNow: false
    };
  }

  const today = hours[clock.dayKey];

  if (!today || !today.isOpen || !isValidHHmm(today.startTime) || !isValidHHmm(today.endTime)) {
    return {
      state: 'CLOSED_TODAY',
      statusText: 'Closed Today',
      nextOpenText: findNextOpeningLabel(hours, clock.dayKey),
      todayHoursText: 'Closed',
      dayName: clock.dayName,
      isOpenNow: false
    };
  }

  const todayHoursText = `${formatTime12h(today.startTime)} – ${formatTime12h(today.endTime)}`;
  const startMin = toMinutes(today.startTime);
  const endMin = toMinutes(today.endTime);

  if (clock.totalMinutes < startMin) {
    return {
      state: 'OPENS_TODAY',
      statusText: `Opens Today at ${formatTime12h(today.startTime)}`,
      nextOpenText: null,
      todayHoursText,
      dayName: clock.dayName,
      isOpenNow: false
    };
  }

  if (clock.totalMinutes >= endMin) {
    return {
      state: 'CLOSED',
      statusText: 'Currently Closed',
      nextOpenText: findNextOpeningLabel(hours, clock.dayKey),
      todayHoursText,
      dayName: clock.dayName,
      isOpenNow: false
    };
  }

  return {
    state: 'OPEN',
    statusText: 'Currently Open',
    nextOpenText: null,
    todayHoursText,
    dayName: clock.dayName,
    isOpenNow: true
  };
}

export function getTodayHoursLabel(hours?: WeeklyOperatingHours, now: Date = new Date()): string {
  const res = computeBusinessStatus(hours, now);
  return res.statusText;
}

export function getOperatingHoursRows(
  hours?: WeeklyOperatingHours,
  now: Date = new Date()
): Array<{
  dayKey: DayOfWeek;
  dayName: string;
  isOpen: boolean;
  hoursText: string;
  isToday: boolean;
}> {
  const todayKey = getTodayDayKeyIST(now);
  return DAYS_OF_WEEK.map((dayKey) => {
    const entry = hours?.[dayKey];
    const isOpen = Boolean(entry?.isOpen && isValidHHmm(entry.startTime) && isValidHHmm(entry.endTime));
    return {
      dayKey,
      dayName: DAY_LABELS[dayKey],
      isOpen,
      hoursText:
        isOpen && entry
          ? `${formatTime12h(entry.startTime)} – ${formatTime12h(entry.endTime)}`
          : 'Closed',
      isToday: dayKey === todayKey
    };
  });
}

export function formatDoctorScheduleSummary(schedule?: WeeklyConsultationSchedule | string): string {
  if (!schedule) return 'Schedule available via Medical Desk';
  if (typeof schedule === 'string') return schedule;

  const availableDays = DAYS_OF_WEEK.filter((d) => schedule[d]?.isAvailable);
  if (availableDays.length === 0) return 'Consultation schedule updating';

  if (availableDays.length === 7) {
    const firstTime = `${schedule.monday.startTime}-${schedule.monday.endTime}`;
    const allSameTime = availableDays.every((d) => `${schedule[d].startTime}-${schedule[d].endTime}` === firstTime);
    if (allSameTime && schedule.monday.startTime && schedule.monday.endTime) {
      return `Monday – Sunday (${formatTime12h(schedule.monday.startTime)} – ${formatTime12h(schedule.monday.endTime)})`;
    }
    return 'Monday – Sunday';
  }

  const dayListText = availableDays.map((d) => DAY_LABELS[d]).join(', ');
  const first = schedule[availableDays[0]];
  const allSameTime = availableDays.every(
    (d) => schedule[d].startTime === first.startTime && schedule[d].endTime === first.endTime
  );

  if (allSameTime && first.startTime && first.endTime) {
    return `${dayListText} (${formatTime12h(first.startTime)} – ${formatTime12h(first.endTime)})`;
  }

  return dayListText;
}

export function getDoctorScheduleRows(
  schedule?: WeeklyConsultationSchedule,
  now: Date = new Date()
): Array<{
  dayName: string;
  isAvailable: boolean;
  timeRange: string;
  isToday: boolean;
}> {
  const todayKey = getTodayDayKeyIST(now);
  return DAYS_OF_WEEK.map((day) => {
    const entry = schedule?.[day];
    const isAvailable = Boolean(entry?.isAvailable);
    return {
      dayName: DAY_LABELS[day],
      isAvailable,
      timeRange:
        isAvailable && entry?.startTime && entry?.endTime
          ? `${formatTime12h(entry.startTime)} – ${formatTime12h(entry.endTime)}`
          : 'Not Consulting',
      isToday: day === todayKey
    };
  });
}

export function isValidGoogleMapsEmbedUrl(val?: string): boolean {
  if (!val) return false;
  try {
    const parsed = new URL(val.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    const isGoogle =
      host === 'www.google.com' ||
      host === 'google.com' ||
      host === 'maps.google.com' ||
      host.startsWith('www.google.');
    if (!isGoogle) return false;
    return (
      parsed.pathname.startsWith('/maps/embed') ||
      parsed.pathname.startsWith('/maps/d/embed') ||
      (parsed.pathname.startsWith('/maps') && parsed.searchParams.get('output') === 'embed')
    );
  } catch {
    return false;
  }
}

export function optimizeCloudinaryUrl(url?: string, width = 800): string {
  if (!url) return '';
  if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
    return url.replace('/upload/', `/upload/f_auto,q_auto,w_${width}/`);
  }
  return url;
}
