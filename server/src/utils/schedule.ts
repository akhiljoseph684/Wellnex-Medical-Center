export const DAYS_OF_WEEK = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday'
] as const;

export type DayOfWeek = typeof DAYS_OF_WEEK[number];

export interface DayOperatingHours {
  isOpen: boolean;
  startTime: string;
  endTime: string;
}

export type WeeklyOperatingHours = Record<DayOfWeek, DayOperatingHours>;

export interface DayConsultationSchedule {
  isAvailable: boolean;
  startTime: string;
  endTime: string;
}

export type WeeklyConsultationSchedule = Record<DayOfWeek, DayConsultationSchedule>;

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidTimeHHmm(time: string): boolean {
  return TIME_24H_REGEX.test(time);
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function formatTime12Hour(hhmm: string): string {
  if (!isValidTimeHHmm(hhmm)) return hhmm || '';
  const [h, m] = hhmm.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function isEndTimeAfterStartTime(startTime: string, endTime: string): boolean {
  if (!isValidTimeHHmm(startTime) || !isValidTimeHHmm(endTime)) {
    return false;
  }
  return timeToMinutes(endTime) > timeToMinutes(startTime);
}

export function getDefaultWeeklyOperatingHours(): WeeklyOperatingHours {
  return {
    monday: { isOpen: true, startTime: '08:00', endTime: '21:00' },
    tuesday: { isOpen: true, startTime: '08:00', endTime: '21:00' },
    wednesday: { isOpen: true, startTime: '08:00', endTime: '21:00' },
    thursday: { isOpen: true, startTime: '08:00', endTime: '21:00' },
    friday: { isOpen: true, startTime: '08:00', endTime: '21:00' },
    saturday: { isOpen: true, startTime: '08:00', endTime: '21:00' },
    sunday: { isOpen: true, startTime: '08:00', endTime: '13:00' }
  };
}

export function getDefaultWeeklyConsultationSchedule(): WeeklyConsultationSchedule {
  return {
    monday: { isAvailable: true, startTime: '09:00', endTime: '13:00' },
    tuesday: { isAvailable: true, startTime: '09:00', endTime: '13:00' },
    wednesday: { isAvailable: true, startTime: '09:00', endTime: '13:00' },
    thursday: { isAvailable: true, startTime: '09:00', endTime: '13:00' },
    friday: { isAvailable: true, startTime: '09:00', endTime: '13:00' },
    saturday: { isAvailable: true, startTime: '09:00', endTime: '13:00' },
    sunday: { isAvailable: false, startTime: '', endTime: '' }
  };
}

/**
 * Parses 12-hour time like "8:00 AM" or "9:30 PM" to "08:00" / "21:30"
 */
export function parse12HourTo24Hour(input: string): string | null {
  const clean = input.trim().toUpperCase();
  if (isValidTimeHHmm(clean)) return clean;

  const match = clean.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const minutes = match[2] ? parseInt(match[2], 10) : 0;
  const meridiem = match[3];

  if (hours < 1 || hours > 12 || minutes > 59) return null;
  if (meridiem === 'AM') {
    if (hours === 12) hours = 0;
  } else {
    if (hours !== 12) hours += 12;
  }

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Migrates legacy operatingHours string (if present) into 7-day structured format.
 */
export function migrateLegacyOperatingHours(raw: unknown): WeeklyOperatingHours {
  if (raw && typeof raw === 'object' && 'monday' in (raw as Record<string, unknown>)) {
    const defaults = getDefaultWeeklyOperatingHours();
    const obj = raw as Partial<WeeklyOperatingHours>;
    const normalized = { ...defaults };
    for (const day of DAYS_OF_WEEK) {
      if (obj[day]) {
        normalized[day] = {
          isOpen: Boolean(obj[day]!.isOpen),
          startTime: obj[day]!.startTime || (obj[day]!.isOpen ? defaults[day].startTime : ''),
          endTime: obj[day]!.endTime || (obj[day]!.isOpen ? defaults[day].endTime : '')
        };
      }
    }
    return normalized;
  }

  const defaults = getDefaultWeeklyOperatingHours();
  if (typeof raw !== 'string' || !raw.trim()) {
    return defaults;
  }

  // Try parsing segments separated by | or ,
  const segments = raw.split('|').map(s => s.trim());
  for (const segment of segments) {
    const timeMatch = segment.match(/(\d{1,2}(?::\d{2})?\s*(?:AM|PM))\s*[-–to]+\s*(\d{1,2}(?::\d{2})?\s*(?:AM|PM))/i);
    if (!timeMatch) continue;
    const start = parse12HourTo24Hour(timeMatch[1]);
    const end = parse12HourTo24Hour(timeMatch[2]);
    if (!start || !end || !isEndTimeAfterStartTime(start, end)) continue;

    const lower = segment.toLowerCase();
    if (lower.includes('mon') && lower.includes('sat')) {
      for (const d of ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as DayOfWeek[]) {
        defaults[d] = { isOpen: true, startTime: start, endTime: end };
      }
    } else if (lower.includes('mon') && lower.includes('fri')) {
      for (const d of ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] as DayOfWeek[]) {
        defaults[d] = { isOpen: true, startTime: start, endTime: end };
      }
    } else if (lower.includes('sun')) {
      defaults.sunday = { isOpen: true, startTime: start, endTime: end };
    }
  }

  return defaults;
}

/**
 * Reliably converts legacy doctor consultationSchedule string when possible.
 * Returns { converted, parsed } indicating whether interpretation was unambiguous.
 */
export function migrateLegacyDoctorSchedule(raw: unknown): {
  schedule: WeeklyConsultationSchedule;
  reliablyParsed: boolean;
} {
  if (raw && typeof raw === 'object' && 'monday' in (raw as Record<string, unknown>)) {
    const defaults = getDefaultWeeklyConsultationSchedule();
    const obj = raw as Partial<WeeklyConsultationSchedule>;
    const normalized = { ...defaults };
    for (const day of DAYS_OF_WEEK) {
      if (obj[day]) {
        normalized[day] = {
          isAvailable: Boolean(obj[day]!.isAvailable),
          startTime: obj[day]!.isAvailable ? (obj[day]!.startTime || '09:00') : '',
          endTime: obj[day]!.isAvailable ? (obj[day]!.endTime || '17:00') : ''
        };
      }
    }
    return { schedule: normalized, reliablyParsed: true };
  }

  const base = getDefaultWeeklyConsultationSchedule();
  if (typeof raw !== 'string' || !raw.trim()) {
    return { schedule: base, reliablyParsed: false };
  }

  const timeMatch = raw.match(/(\d{1,2}(?::\d{2})?\s*(?:AM|PM))\s*[-–to]+\s*(\d{1,2}(?::\d{2})?\s*(?:AM|PM))/i);
  if (!timeMatch) {
    return { schedule: base, reliablyParsed: false };
  }
  const start = parse12HourTo24Hour(timeMatch[1]);
  const end = parse12HourTo24Hour(timeMatch[2]);
  if (!start || !end || !isEndTimeAfterStartTime(start, end)) {
    return { schedule: base, reliablyParsed: false };
  }

  const lower = raw.toLowerCase();
  const result: WeeklyConsultationSchedule = {
    monday: { isAvailable: false, startTime: '', endTime: '' },
    tuesday: { isAvailable: false, startTime: '', endTime: '' },
    wednesday: { isAvailable: false, startTime: '', endTime: '' },
    thursday: { isAvailable: false, startTime: '', endTime: '' },
    friday: { isAvailable: false, startTime: '', endTime: '' },
    saturday: { isAvailable: false, startTime: '', endTime: '' },
    sunday: { isAvailable: false, startTime: '', endTime: '' }
  };

  let matchedAny = false;
  if (lower.includes('every day') || (lower.includes('mon') && lower.includes('sun'))) {
    for (const d of DAYS_OF_WEEK) {
      result[d] = { isAvailable: true, startTime: start, endTime: end };
    }
    matchedAny = true;
  } else if (lower.includes('mon') && lower.includes('sat')) {
    for (const d of ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as DayOfWeek[]) {
      result[d] = { isAvailable: true, startTime: start, endTime: end };
    }
    matchedAny = true;
  } else if (lower.includes('mon') && lower.includes('fri')) {
    for (const d of ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] as DayOfWeek[]) {
      result[d] = { isAvailable: true, startTime: start, endTime: end };
    }
    matchedAny = true;
  } else {
    const shortMap: Record<string, DayOfWeek> = {
      mon: 'monday',
      tue: 'tuesday',
      wed: 'wednesday',
      thu: 'thursday',
      fri: 'friday',
      sat: 'saturday',
      sun: 'sunday'
    };
    for (const [abbr, full] of Object.entries(shortMap)) {
      if (lower.includes(abbr)) {
        result[full] = { isAvailable: true, startTime: start, endTime: end };
        matchedAny = true;
      }
    }
  }

  return matchedAny ? { schedule: result, reliablyParsed: true } : { schedule: base, reliablyParsed: false };
}
