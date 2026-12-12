import { connectDB } from '../config/db.js';
import { Setting } from '../models/Setting.js';
import { Doctor } from '../models/Doctor.js';
import { LabPackage } from '../models/LabPackage.js';
import {
  migrateLegacyOperatingHours,
  migrateLegacyDoctorSchedule
} from '../utils/schedule.js';
import mongoose from 'mongoose';

/**
 * Idempotent migration script to preserve existing MongoDB records while upgrading schemas:
 * 1. Settings.operatingHours string -> 7-day weekly structure
 * 2. Doctor.consultationSchedule string -> 7-day weekly structure (if reliably parseable)
 * 3. LabPackage.price string -> numeric price + offerPrice
 */
export async function runMigrations(): Promise<{
  settingsMigrated: number;
  doctorsMigrated: number;
  doctorsSkipped: number;
  packagesMigrated: number;
}> {
  let settingsMigrated = 0;
  let doctorsMigrated = 0;
  let doctorsSkipped = 0;
  let packagesMigrated = 0;

  // 1. Settings operatingHours migration
  const rawSettings = await Setting.collection.find({}).toArray();
  for (const doc of rawSettings) {
    if (typeof doc.operatingHours === 'string' || !doc.operatingHours || !doc.operatingHours.monday) {
      const structured = migrateLegacyOperatingHours(doc.operatingHours);
      await Setting.collection.updateOne(
        { _id: doc._id },
        {
          $set: {
            operatingHours: structured,
            timezone: doc.timezone || 'Asia/Kolkata'
          }
        }
      );
      settingsMigrated++;
      console.log(`[Migrate]: Converted Settings (${doc._id}) operatingHours to 7-day schedule.`);
    }
  }

  // 2. Doctor consultationSchedule migration
  const rawDoctors = await Doctor.collection.find({}).toArray();
  for (const doc of rawDoctors) {
    if (typeof doc.consultationSchedule === 'string') {
      const { schedule, reliablyParsed } = migrateLegacyDoctorSchedule(doc.consultationSchedule);
      if (reliablyParsed) {
        await Doctor.collection.updateOne(
          { _id: doc._id },
          { $set: { consultationSchedule: schedule } }
        );
        doctorsMigrated++;
        console.log(`[Migrate]: Converted Doctor "${doc.name}" schedule -> weekly structure.`);
      } else {
        doctorsSkipped++;
        console.warn(
          `[Migrate WARNING]: Doctor "${doc.name}" schedule "${doc.consultationSchedule}" could not be unambiguously parsed. Preserved raw field for manual admin review.`
        );
      }
    }
  }

  // 3. LabPackage price migration
  const rawPackages = await LabPackage.collection.find({}).toArray();
  for (const pkg of rawPackages) {
    if (typeof pkg.price === 'string') {
      const cleaned = pkg.price.replace(/[^0-9.]/g, '');
      const numeric = cleaned ? parseFloat(cleaned) : 0;
      await LabPackage.collection.updateOne(
        { _id: pkg._id },
        {
          $set: {
            price: Number.isNaN(numeric) ? 0 : numeric,
            offerPrice: pkg.offerPrice ?? null
          }
        }
      );
      packagesMigrated++;
      console.log(`[Migrate]: Converted LabPackage "${pkg.name}" price string to numeric.`);
    }
  }

  return { settingsMigrated, doctorsMigrated, doctorsSkipped, packagesMigrated };
}

async function main() {
  console.log('[Migrate]: Connecting to MongoDB...');
  await connectDB();
  const summary = await runMigrations();
  console.log('[Migrate]: Completed:', summary);
  await mongoose.disconnect();
  process.exit(0);
}

if (process.argv[1]?.endsWith('migrate.ts') || process.argv[1]?.endsWith('migrate.js')) {
  main().catch((err) => {
    console.error('[Migrate Error]:', err);
    process.exit(1);
  });
}
