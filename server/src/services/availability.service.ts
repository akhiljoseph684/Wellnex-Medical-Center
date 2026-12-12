import { Types } from "mongoose";
import { Doctor } from "../models/Doctor.js";
import {
  DoctorAvailability,
  HalfDaySession,
} from "../models/DoctorAvailability.js";
import {
  getDayInfoFromDateString,
  getISTClock,
  normalizeDateString,
} from "../utils/timezone.js";
import {
  WeeklyConsultationSchedule,
  formatTime12Hour,
  isValidTimeHHmm,
  migrateLegacyDoctorSchedule,
  timeToMinutes,
} from "../utils/schedule.js";

export type ComputedDoctorStatusCode =
  | "AVAILABLE"
  | "OPENS_LATER"
  | "ON_LEAVE"
  | "HALF_DAY"
  | "NOT_AVAILABLE";

export interface DoctorComputedStatus {
  status: ComputedDoctorStatusCode;
  label: string;
  message: string;
  badgeColor: "green" | "red" | "orange" | "grey";
  isAvailableNow: boolean;
  day: string;
  date: string;
  nextAvailableTime: string | null;
  startTime?: string;
  endTime?: string;
  reason?: string;
  session?: HalfDaySession;
  startDate?: string;
  endDate?: string;
  note?: string;
  isSpecialStatus: boolean;
}

export interface DoctorAvailabilityTarget {
  _id: any;
  isPublished?: boolean;
  consultationSchedule?: any;
}

export class AvailabilityService {
  /**
   * Computes a doctor's live availability status combining:
   * 1. Published/active status
   * 2. Active date-based special override records (ON_LEAVE, UNAVAILABLE, HALF_DAY, AVAILABLE)
   * 3. Doctor's regular weekly consultation schedule + Asia/Kolkata current clock (end time exclusive)
   */
  static async getDoctorStatusOnDate(
    doctorOrId: DoctorAvailabilityTarget | Types.ObjectId | string,
    targetDateStr?: string,
    nowDate: Date = new Date(),
  ): Promise<DoctorComputedStatus> {
    let doctorDoc: DoctorAvailabilityTarget | null = null;

    if (
      typeof doctorOrId === "string" ||
      doctorOrId instanceof Types.ObjectId
    ) {
      doctorDoc =
        await Doctor.findById(doctorOrId).lean<DoctorAvailabilityTarget>();
    } else {
      doctorDoc = doctorOrId;
    }

    const istClock = getISTClock(nowDate);
    const dateToCheck = targetDateStr
      ? normalizeDateString(targetDateStr)
      : istClock.dateStr;
    const isToday = dateToCheck === istClock.dateStr;
    const { weekdayKey, dayName } = getDayInfoFromDateString(dateToCheck);

    // 1. Check whether doctor exists and is published/active
    if (!doctorDoc || doctorDoc.isPublished === false) {
      return {
        status: "NOT_AVAILABLE",
        label: "Not Available",
        message: "Not Available",
        badgeColor: "grey",
        isAvailableNow: false,
        day: dayName,
        date: dateToCheck,
        nextAvailableTime: null,
        isSpecialStatus: false,
      };
    }

    const docId = new Types.ObjectId((doctorDoc._id as any).toString());

    // Normalize consultation schedule safely
    let schedule: WeeklyConsultationSchedule | undefined;
    if (
      doctorDoc.consultationSchedule &&
      typeof doctorDoc.consultationSchedule === "object" &&
      "monday" in doctorDoc.consultationSchedule
    ) {
      schedule = doctorDoc.consultationSchedule as WeeklyConsultationSchedule;
    } else if (typeof (doctorDoc as any).consultationSchedule === "string") {
      schedule = migrateLegacyDoctorSchedule(
        (doctorDoc as any).consultationSchedule,
      ).schedule;
    }

    const regularDaySchedule = schedule?.[weekdayKey];

    // 2. Check special date-based availability override record (highest priority)
    const record = await DoctorAvailability.findOne({
      doctorId: docId,
      startDate: { $lte: dateToCheck },
      endDate: { $gte: dateToCheck },
    }).sort({ createdAt: -1 });

    if (
      !regularDaySchedule ||
      !regularDaySchedule.isAvailable ||
      !isValidTimeHHmm(regularDaySchedule.startTime) ||
      !isValidTimeHHmm(regularDaySchedule.endTime)
    ) {
      const msg = isToday ? "Not Available Today" : "Not Available";
      return {
        status: "NOT_AVAILABLE",
        label: msg,
        message: msg,
        badgeColor: "grey",
        isAvailableNow: false,
        day: dayName,
        date: dateToCheck,
        nextAvailableTime: null,
        isSpecialStatus: false,
      };
    }

    if (record) {
      // 3. ON_LEAVE
      if (record.status === "ON_LEAVE") {
        const msg = isToday ? "On Leave Today" : "On Leave";
        return {
          status: "ON_LEAVE",
          label: msg,
          message: msg,
          badgeColor: "red",
          isAvailableNow: false,
          day: dayName,
          date: dateToCheck,
          nextAvailableTime: null,
          reason: record.note || undefined,
          session: record.session,
          startDate: record.startDate,
          endDate: record.endDate,
          note: record.note,
          isSpecialStatus: true,
        };
      }

      // 4. UNAVAILABLE override
      if (record.status === "UNAVAILABLE") {
        const msg = isToday ? "Not Available Today" : "Not Available";
        return {
          status: "NOT_AVAILABLE",
          label: msg,
          message: msg,
          badgeColor: "grey",
          isAvailableNow: false,
          day: dayName,
          date: dateToCheck,
          nextAvailableTime: null,
          reason: record.note || undefined,
          startDate: record.startDate,
          endDate: record.endDate,
          note: record.note,
          isSpecialStatus: true,
        };
      }

      // 5. HALF_DAY override
      if (record.status === "HALF_DAY") {
        let startTime = record.startTime || "";
        let endTime = record.endTime || "";

        if (!isValidTimeHHmm(startTime) || !isValidTimeHHmm(endTime)) {
          if (record.session === "AFTERNOON") {
            startTime = "14:00";
            endTime = "18:00";
          } else {
            // Default MORNING or unspecified half-day window
            startTime = "09:00";
            endTime = "13:00";
          }
        }

        const sessionLabel = record.session
          ? `Half Day (${record.session.charAt(0) + record.session.slice(1).toLowerCase()})`
          : "Half Day";

        if (isToday) {
          const startMin = timeToMinutes(startTime);
          const endMin = timeToMinutes(endTime);
          const nowMin = istClock.totalMinutes;

          if (nowMin < startMin) {
            const opensMsg = `Consultation Starts at ${formatTime12Hour(startTime)}`;
            return {
              status: "OPENS_LATER",
              label: `${sessionLabel} · ${opensMsg}`,
              message: opensMsg,
              badgeColor: "orange",
              isAvailableNow: false,
              day: dayName,
              date: dateToCheck,
              nextAvailableTime: formatTime12Hour(startTime),
              startTime,
              endTime,
              reason: record.note || undefined,
              session: record.session,
              startDate: record.startDate,
              endDate: record.endDate,
              note: record.note,
              isSpecialStatus: true,
            };
          }

          if (nowMin >= endMin) {
            return {
              status: "NOT_AVAILABLE",
              label: "Not Available",
              message: "Not Available",
              badgeColor: "grey",
              isAvailableNow: false,
              day: dayName,
              date: dateToCheck,
              nextAvailableTime: null,
              startTime,
              endTime,
              reason: record.note || undefined,
              session: record.session,
              startDate: record.startDate,
              endDate: record.endDate,
              note: record.note,
              isSpecialStatus: true,
            };
          }
        }

        return {
          status: "HALF_DAY",
          label: sessionLabel,
          message: sessionLabel,
          badgeColor: "orange",
          isAvailableNow: isToday,
          day: dayName,
          date: dateToCheck,
          nextAvailableTime: null,
          startTime,
          endTime,
          reason: record.note || undefined,
          session: record.session,
          startDate: record.startDate,
          endDate: record.endDate,
          note: record.note,
          isSpecialStatus: true,
        };
      }

      // 6. Special AVAILABLE confirmation override
      if (record.status === "AVAILABLE") {
        const startTime = isValidTimeHHmm(record.startTime || "")
          ? record.startTime!
          : regularDaySchedule?.isAvailable &&
              isValidTimeHHmm(regularDaySchedule.startTime)
            ? regularDaySchedule.startTime
            : "09:00";
        const endTime = isValidTimeHHmm(record.endTime || "")
          ? record.endTime!
          : regularDaySchedule?.isAvailable &&
              isValidTimeHHmm(regularDaySchedule.endTime)
            ? regularDaySchedule.endTime
            : "17:00";

        return this.evaluateTimeWindow({
          startTime,
          endTime,
          isToday,
          nowMinutes: istClock.totalMinutes,
          dayName,
          dateToCheck,
          note: record.note,
          startDate: record.startDate,
          endDate: record.endDate,
          isSpecialStatus: true,
        });
      }
    }

    return this.evaluateTimeWindow({
      startTime: regularDaySchedule.startTime,
      endTime: regularDaySchedule.endTime,
      isToday,
      nowMinutes: istClock.totalMinutes,
      dayName,
      dateToCheck,
      isSpecialStatus: false,
    });
  }

  private static evaluateTimeWindow(params: {
    startTime: string;
    endTime: string;
    isToday: boolean;
    nowMinutes: number;
    dayName: string;
    dateToCheck: string;
    note?: string;
    startDate?: string;
    endDate?: string;
    isSpecialStatus: boolean;
  }): DoctorComputedStatus {
    const {
      startTime,
      endTime,
      isToday,
      nowMinutes,
      dayName,
      dateToCheck,
      note,
      startDate,
      endDate,
      isSpecialStatus,
    } = params;

    const startMin = timeToMinutes(startTime);
    const endMin = timeToMinutes(endTime);

    if (isToday) {
      // 8. Before consultation start
      if (nowMinutes < startMin) {
        const msg = `Consultation Starts at ${formatTime12Hour(startTime)}`;
        return {
          status: "OPENS_LATER",
          label: msg,
          message: msg,
          badgeColor: "orange",
          isAvailableNow: false,
          day: dayName,
          date: dateToCheck,
          nextAvailableTime: formatTime12Hour(startTime),
          startTime,
          endTime,
          note,
          startDate,
          endDate,
          isSpecialStatus,
        };
      }

      // 10. At or after consultation end (exclusive)
      if (nowMinutes >= endMin) {
        return {
          status: "NOT_AVAILABLE",
          label: "Not Available",
          message: "Not Available",
          badgeColor: "grey",
          isAvailableNow: false,
          day: dayName,
          date: dateToCheck,
          nextAvailableTime: null,
          startTime,
          endTime,
          note,
          startDate,
          endDate,
          isSpecialStatus,
        };
      }
    }

    // 9. Inside active consultation hours (or scheduled on target future date)
    return {
      status: "AVAILABLE",
      label: "Available",
      message: "Available",
      badgeColor: "green",
      isAvailableNow: isToday,
      day: dayName,
      date: dateToCheck,
      nextAvailableTime: null,
      startTime,
      endTime,
      note,
      startDate,
      endDate,
      isSpecialStatus,
    };
  }

  /**
   * Validates if there are overlapping availability records for the doctor
   */
  static async checkDateConflict(
    doctorId: Types.ObjectId | string,
    startDate: string,
    endDate: string,
    excludeRecordId?: Types.ObjectId | string,
  ): Promise<boolean> {
    const query: any = {
      doctorId: new Types.ObjectId(doctorId.toString()),
      startDate: { $lte: endDate },
      endDate: { $gte: startDate },
    };

    if (excludeRecordId) {
      query._id = { $ne: new Types.ObjectId(excludeRecordId.toString()) };
    }

    const conflict = await DoctorAvailability.findOne(query);
    return !!conflict;
  }
}
