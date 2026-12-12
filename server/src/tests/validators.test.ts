import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isEndTimeAfterStartTime,
  migrateLegacyOperatingHours,
  migrateLegacyDoctorSchedule,
  parse12HourTo24Hour
} from '../utils/schedule.js';
import { parseCookies } from '../utils/cookies.js';
import { getDayInfoFromDateString, getISTClock } from '../utils/timezone.js';
import {
  isValidGoogleMapsEmbedUrl,
  settingSchema,
  weeklyOperatingHoursSchema
} from '../validators/setting.validator.js';
import { doctorSchema } from '../validators/doctor.validator.js';
import { serviceSchema } from '../validators/service.validator.js';
import { labPackageSchema } from '../validators/labPackage.validator.js';
import { changePasswordSchema } from '../validators/auth.validator.js';
import { AvailabilityService } from '../services/availability.service.js';
import { DoctorAvailability } from '../models/DoctorAvailability.js';
import { Doctor } from '../models/Doctor.js';
import { Service } from '../models/Service.js';
import { LabPackage } from '../models/LabPackage.js';
import { DoctorController } from '../controllers/doctor.controller.js';
import { ServiceController } from '../controllers/service.controller.js';
import { LabPackageController } from '../controllers/labPackage.controller.js';
import { buildPaginationMeta, parsePaginationQuery } from '../utils/pagination.js';
import { Types } from 'mongoose';

describe('Schedule & Migration Helpers', () => {
  it('converts 12-hour times accurately to 24-hour HH:mm', () => {
    assert.equal(parse12HourTo24Hour('8:00 AM'), '08:00');
    assert.equal(parse12HourTo24Hour('1:30 PM'), '13:30');
    assert.equal(parse12HourTo24Hour('9:00 PM'), '21:00');
  });

  it('validates end time strictly after start time', () => {
    assert.equal(isEndTimeAfterStartTime('09:00', '17:00'), true);
    assert.equal(isEndTimeAfterStartTime('17:00', '09:00'), false);
    assert.equal(isEndTimeAfterStartTime('09:00', '09:00'), false);
  });

  it('migrates legacy operatingHours string to 7-day structure', () => {
    const res = migrateLegacyOperatingHours('Monday - Saturday: 8:00 AM - 9:00 PM | Sunday: 8:00 AM - 1:00 PM');
    assert.equal(res.monday.isOpen, true);
    assert.equal(res.monday.startTime, '08:00');
    assert.equal(res.monday.endTime, '21:00');
    assert.equal(res.sunday.endTime, '13:00');
  });

  it('migrates interpretable legacy doctor schedule strings and flags ambiguous ones', () => {
    const parsed = migrateLegacyDoctorSchedule('Mon - Fri: 9:00 AM - 5:00 PM');
    assert.equal(parsed.reliablyParsed, true);
    assert.equal(parsed.schedule.monday.isAvailable, true);
    assert.equal(parsed.schedule.saturday.isAvailable, false);

    const ambiguous = migrateLegacyDoctorSchedule('By appointment only');
    assert.equal(ambiguous.reliablyParsed, false);
  });
});

describe('Cookie Parsing & Zod Validators', () => {
  it('parses HTTP cookies safely', () => {
    const parsed = parseCookies({
      headers: { cookie: 'wellnex_access_token=abc.def; wellnex_refresh_token=xyz%3D123' }
    } as any);
    assert.equal(parsed.wellnex_access_token, 'abc.def');
    assert.equal(parsed.wellnex_refresh_token, 'xyz=123');
  });

  it('rejects operatingHours where endTime <= startTime on open days', () => {
    const validWeek = migrateLegacyOperatingHours('');
    validWeek.monday = { isOpen: true, startTime: '18:00', endTime: '09:00' };
    const result = weeklyOperatingHoursSchema.safeParse(validWeek);
    assert.equal(result.success, false);
  });

  it('allows closed days without time values in settings and doctors', () => {
    const validWeek = migrateLegacyOperatingHours('');
    validWeek.sunday = { isOpen: false, startTime: '', endTime: '' };
    const res = settingSchema.safeParse({ operatingHours: validWeek });
    assert.equal(res.success, true);

    const { schedule } = migrateLegacyDoctorSchedule('Mon - Fri: 9:00 AM - 5:00 PM');
    const docRes = doctorSchema.safeParse({
      name: 'Dr. Test',
      qualifications: 'MBBS',
      specialization: 'General',
      consultationSchedule: schedule
    });
    assert.equal(docRes.success, true);
  });

  it('rejects negative prices, offerPrice > price, or empty tests on LabPackage', () => {
    const badOffer = labPackageSchema.safeParse({
      name: 'Pkg',
      price: 400,
      offerPrice: 500,
      tests: ['CBC']
    });
    assert.equal(badOffer.success, false);

    const emptyTests = labPackageSchema.safeParse({
      name: 'Pkg',
      price: 400,
      tests: []
    });
    assert.equal(emptyTests.success, false);

    const validPkg = labPackageSchema.safeParse({
      name: 'Mini Package',
      price: 499,
      offerPrice: 399,
      tests: ['Blood Sugar']
    });
    assert.equal(validPkg.success, true);
  });

  it('validates Google Maps Embed URLs strictly against Google Maps embed origins', () => {
    assert.equal(isValidGoogleMapsEmbedUrl(''), true);
    assert.equal(
      isValidGoogleMapsEmbedUrl('https://www.google.com/maps/embed?pb=!1m18!1m12!1m3'),
      true
    );
    assert.equal(isValidGoogleMapsEmbedUrl('https://evil.example.com/phish'), false);
    assert.equal(isValidGoogleMapsEmbedUrl('javascript:alert(1)'), false);
  });

  it('validates password confirmation mismatch and reuse in changePasswordSchema', () => {
    const mismatch = changePasswordSchema.safeParse({
      currentPassword: 'OldPassword123',
      newPassword: 'NewPassword123',
      confirmPassword: 'DifferentPassword'
    });
    assert.equal(mismatch.success, false);

    const sameAsOld = changePasswordSchema.safeParse({
      currentPassword: 'SamePassword123',
      newPassword: 'SamePassword123',
      confirmPassword: 'SamePassword123'
    });
    assert.equal(sameAsOld.success, false);

    const ok = changePasswordSchema.safeParse({
      currentPassword: 'OldPassword123',
      newPassword: 'NewStrongPassword123!',
      confirmPassword: 'NewStrongPassword123!'
    });
    assert.equal(ok.success, true);
  });
});

describe('Dynamic Doctor Availability & IST Time Rules', () => {
  it('returns Not Available Today on weekdays when the doctor does not work (e.g. Friday)', async () => {
    const originalFindOne = DoctorAvailability.findOne;
    (DoctorAvailability as any).findOne = () => ({ sort: async () => null });

    try {
      // 2026-12-04 is a Friday in IST; 10:00 AM IST = 04:30 UTC
      const fridayMorningIST = new Date(Date.UTC(2026, 11, 4, 4, 30, 0));
      const istClock = getISTClock(fridayMorningIST);
      assert.equal(istClock.dayName, 'Friday');

      const doc = {
        _id: new Types.ObjectId(),
        isPublished: true,
        consultationSchedule: {
          monday: { isAvailable: true, startTime: '09:00', endTime: '14:00' },
          tuesday: { isAvailable: true, startTime: '09:00', endTime: '14:00' },
          wednesday: { isAvailable: true, startTime: '09:00', endTime: '14:00' },
          thursday: { isAvailable: true, startTime: '09:00', endTime: '14:00' },
          friday: { isAvailable: false, startTime: '', endTime: '' },
          saturday: { isAvailable: true, startTime: '09:00', endTime: '13:00' },
          sunday: { isAvailable: false, startTime: '', endTime: '' }
        }
      };

      const fridayStatus = await AvailabilityService.getDoctorStatusOnDate(doc as any, undefined, fridayMorningIST);
      assert.equal(fridayStatus.status, 'NOT_AVAILABLE');
      assert.equal(fridayStatus.message, 'Not Available Today');
      assert.equal(fridayStatus.isAvailableNow, false);

      // Monday 2026-12-07 08:00 AM IST = 02:30 UTC -> Consultation Starts at 9:00 AM
      const mon8am = new Date(Date.UTC(2026, 11, 7, 2, 30, 0));
      const beforeOpen = await AvailabilityService.getDoctorStatusOnDate(doc as any, undefined, mon8am);
      assert.equal(beforeOpen.status, 'OPENS_LATER');
      assert.equal(beforeOpen.message, 'Consultation Starts at 9:00 AM');
      assert.equal(beforeOpen.isAvailableNow, false);

      // Monday 10:00 AM IST = 04:30 UTC -> Available
      const mon10am = new Date(Date.UTC(2026, 11, 7, 4, 30, 0));
      const duringHours = await AvailabilityService.getDoctorStatusOnDate(doc as any, undefined, mon10am);
      assert.equal(duringHours.status, 'AVAILABLE');
      assert.equal(duringHours.message, 'Available');
      assert.equal(duringHours.isAvailableNow, true);

      // Monday 2:00 PM IST = 08:30 UTC (exclusive closing boundary) -> Not Available
      const mon2pm = new Date(Date.UTC(2026, 11, 7, 8, 30, 0));
      const atClose = await AvailabilityService.getDoctorStatusOnDate(doc as any, undefined, mon2pm);
      assert.equal(atClose.status, 'NOT_AVAILABLE');
      assert.equal(atClose.message, 'Not Available');
      assert.equal(atClose.isAvailableNow, false);
    } finally {
      (DoctorAvailability as any).findOne = originalFindOne;
    }
  });

  it('prioritizes ON_LEAVE and HALF_DAY overrides over weekly schedule', async () => {
    const fridayMorningIST = new Date(Date.UTC(2026, 11, 4, 4, 30, 0));
    const doc = {
      _id: new Types.ObjectId(),
      isPublished: true,
      consultationSchedule: {
        monday: { isAvailable: true, startTime: '09:00', endTime: '17:00' },
        tuesday: { isAvailable: true, startTime: '09:00', endTime: '17:00' },
        wednesday: { isAvailable: true, startTime: '09:00', endTime: '17:00' },
        thursday: { isAvailable: true, startTime: '09:00', endTime: '17:00' },
        friday: { isAvailable: true, startTime: '09:00', endTime: '17:00' },
        saturday: { isAvailable: true, startTime: '09:00', endTime: '13:00' },
        sunday: { isAvailable: false, startTime: '', endTime: '' }
      }
    };

    const originalFindOne = DoctorAvailability.findOne;
    try {
      (DoctorAvailability as any).findOne = () => ({
        sort: async () => ({
          status: 'ON_LEAVE',
          startDate: '2026-12-04',
          endDate: '2026-12-04',
          note: 'Conference'
        })
      });
      const leaveRes = await AvailabilityService.getDoctorStatusOnDate(doc as any, undefined, fridayMorningIST);
      assert.equal(leaveRes.status, 'ON_LEAVE');
      assert.equal(leaveRes.message, 'On Leave Today');

      // Half Day Morning 09:00 - 13:00 tested at 14:00 IST (08:30 UTC) -> Not Available
      const friday2pmIST = new Date(Date.UTC(2026, 11, 4, 8, 30, 0));
      (DoctorAvailability as any).findOne = () => ({
        sort: async () => ({
          status: 'HALF_DAY',
          session: 'MORNING',
          startDate: '2026-12-04',
          endDate: '2026-12-04'
        })
      });
      const halfDayAfter = await AvailabilityService.getDoctorStatusOnDate(doc as any, undefined, friday2pmIST);
      assert.equal(halfDayAfter.status, 'NOT_AVAILABLE');
      assert.equal(halfDayAfter.isAvailableNow, false);
    } finally {
      (DoctorAvailability as any).findOne = originalFindOne;
    }
  });
});

function createMockRes() {
  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    }
  };
  return res;
}

describe('Pagination & Display Order Removal', () => {
  it('strips displayOrder from doctor, service, and labPackage Zod schemas', () => {
    const { schedule } = migrateLegacyDoctorSchedule('Mon - Fri: 9:00 AM - 5:00 PM');
    const docParsed = doctorSchema.safeParse({
      name: 'Dr. Pagination Test',
      qualifications: 'MBBS',
      specialization: 'General',
      consultationSchedule: schedule,
      displayOrder: 99
    });
    assert.equal(docParsed.success, true);
    if (docParsed.success) {
      assert.equal('displayOrder' in (docParsed.data as any), false);
    }

    const svcParsed = serviceSchema.safeParse({
      name: 'Cardiology OP',
      description: 'Specialist outpatient cardiology clinic',
      displayOrder: 5
    });
    assert.equal(svcParsed.success, true);
    if (svcParsed.success) {
      assert.equal('displayOrder' in (svcParsed.data as any), false);
    }

    const pkgParsed = labPackageSchema.safeParse({
      name: 'Basic Checkup',
      price: 499,
      tests: ['CBC'],
      displayOrder: 3
    });
    assert.equal(pkgParsed.success, true);
    if (pkgParsed.success) {
      assert.equal('displayOrder' in (pkgParsed.data as any), false);
    }
  });

  it('validates page and limit parameters and builds accurate pagination metadata', () => {
    assert.equal(parsePaginationQuery({ page: '0' }).ok, false);
    assert.equal(parsePaginationQuery({ page: '-2' }).ok, false);
    assert.equal(parsePaginationQuery({ page: 'abc' }).ok, false);
    assert.equal(parsePaginationQuery({ limit: '0' }).ok, false);

    const ok = parsePaginationQuery({ page: '2', limit: '12' });
    assert.equal(ok.ok, true);
    if (ok.ok) {
      const meta = buildPaginationMeta(ok.value.page, ok.value.limit, 35);
      assert.equal(meta.skip, 12);
      assert.equal(meta.limit, 12);
      assert.deepEqual(meta.pagination, {
        currentPage: 2,
        limit: 12,
        totalItems: 35,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true
      });
    }

    const clamped = buildPaginationMeta(99, 12, 15);
    assert.equal(clamped.pagination.currentPage, 2);
    assert.equal(clamped.skip, 12);

    const empty = buildPaginationMeta(1, 12, 0);
    assert.deepEqual(empty.pagination, {
      currentPage: 1,
      limit: 12,
      totalItems: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false
    });
  });

  it('paginates public and admin doctors, services, and lab packages with 12 per page and published filters', async () => {
    const origDocCount = Doctor.countDocuments;
    const origDocDistinct = Doctor.distinct;
    const origDocFind = Doctor.find;
    const origDocAvail = DoctorAvailability.findOne;
    const origSvcCount = Service.countDocuments;
    const origSvcFind = Service.find;
    const origPkgCount = LabPackage.countDocuments;
    const origPkgFind = LabPackage.find;

    try {
      let capturedDocFilter: any = null;
      let capturedDocSkip = -1;
      let capturedDocLimit = -1;

      (Doctor as any).countDocuments = async (filter: any) => {
        capturedDocFilter = filter;
        return 25;
      };
      (Doctor as any).distinct = async () => ['Pediatrics', 'Cardiology'];
      (Doctor as any).find = () => ({
        select: () => ({
          sort: () => ({
            skip: (s: number) => {
              capturedDocSkip = s;
              return {
                limit: (l: number) => {
                  capturedDocLimit = l;
                  return {
                    lean: async () => [
                      {
                        _id: new Types.ObjectId(),
                        name: 'Dr. Page Two',
                        slug: 'dr-page-two',
                        isPublished: true,
                        consultationSchedule: migrateLegacyDoctorSchedule('Mon - Fri: 9:00 AM - 5:00 PM').schedule
                      }
                    ]
                  };
                }
              };
            }
          })
        })
      });
      (DoctorAvailability as any).findOne = () => ({ sort: async () => null });

      const docReq: any = { query: { page: '2', limit: '12', search: 'Page' } };
      const docRes = createMockRes();
      await DoctorController.getPublicDoctors(docReq, docRes, () => {});
      assert.equal(docRes.statusCode, 200);
      assert.equal(capturedDocFilter.isPublished, true);
      assert.equal(capturedDocSkip, 12);
      assert.equal(capturedDocLimit, 12);
      assert.equal(docRes.body.pagination.currentPage, 2);
      assert.equal(docRes.body.pagination.totalItems, 25);
      assert.equal(docRes.body.pagination.totalPages, 3);
      assert.deepEqual(docRes.body.filters.specializations, ['Cardiology', 'Pediatrics']);

      // Reject invalid page number on services
      const badReq: any = { query: { page: '0' } };
      const badRes = createMockRes();
      await ServiceController.getPublicServices(badReq, badRes, () => {});
      assert.equal(badRes.statusCode, 400);
      assert.equal(badRes.body.success, false);

      // Admin LabPackage pagination & legacy displayOrder strip
      (LabPackage as any).countDocuments = async () => 14;
      (LabPackage as any).find = () => ({
        select: () => ({
          sort: () => ({
            skip: () => ({
              limit: () => ({
                lean: async () => [
                  {
                    _id: 'pkg-1',
                    name: 'Master Check',
                    price: 1000,
                    offerPrice: 799,
                    tests: ['CBC'],
                    displayOrder: 4,
                    isPublished: false
                  }
                ]
              })
            })
          })
        })
      });

      const pkgReq: any = { query: { page: '2', limit: '12' } };
      const pkgRes = createMockRes();
      await LabPackageController.getAdminPackages(pkgReq, pkgRes, () => {});
      assert.equal(pkgRes.statusCode, 200);
      assert.equal(pkgRes.body.pagination.totalPages, 2);
      assert.equal(pkgRes.body.pagination.hasPreviousPage, true);
      assert.equal('displayOrder' in pkgRes.body.data[0], false);
    } finally {
      (Doctor as any).countDocuments = origDocCount;
      (Doctor as any).distinct = origDocDistinct;
      (Doctor as any).find = origDocFind;
      (DoctorAvailability as any).findOne = origDocAvail;
      (Service as any).countDocuments = origSvcCount;
      (Service as any).find = origSvcFind;
      (LabPackage as any).countDocuments = origPkgCount;
      (LabPackage as any).find = origPkgFind;
    }
  });
});
