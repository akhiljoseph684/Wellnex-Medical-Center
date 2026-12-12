import { Request, Response, NextFunction } from 'express';
import { Setting, ISetting } from '../models/Setting.js';
import { migrateLegacyOperatingHours, getDefaultWeeklyOperatingHours } from '../utils/schedule.js';
import { SECTION_VALIDATORS } from '../validators/setting.validator.js';
import { ZodError } from 'zod';

async function getOrCreateNormalizedSettings(): Promise<ISetting> {
  // Query raw lean doc first to check legacy string format safely
  const rawDoc = await Setting.collection.findOne({});
  if (!rawDoc) {
    return Setting.create({
      timezone: 'Asia/Kolkata',
      operatingHours: getDefaultWeeklyOperatingHours()
    });
  }

  // Transparently migrate legacy string operatingHours on read without dropping data
  if (typeof rawDoc.operatingHours === 'string' || !rawDoc.operatingHours || !rawDoc.operatingHours.monday) {
    const migratedHours = migrateLegacyOperatingHours(rawDoc.operatingHours);
    await Setting.collection.updateOne(
      { _id: rawDoc._id },
      {
        $set: {
          operatingHours: migratedHours,
          timezone: rawDoc.timezone || 'Asia/Kolkata'
        }
      }
    );
  }

  const normalized = await Setting.findById(rawDoc._id);
  return normalized!;
}

export class SettingController {
  // Public: Get business settings
  static async getPublicSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const settings = await getOrCreateNormalizedSettings();
      res.status(200).json({
        success: true,
        data: settings
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Get business settings
  static async getAdminSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const settings = await getOrCreateNormalizedSettings();
      res.status(200).json({
        success: true,
        data: settings
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Update full or partial business settings
  static async updateSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = req.body;
      let settings = await getOrCreateNormalizedSettings();

      // Sync instagramUrl <-> socialLinks.instagram cleanly if one is provided
      if (data.socialLinks && data.socialLinks.instagram !== undefined && data.instagramUrl === undefined) {
        data.instagramUrl = data.socialLinks.instagram;
      } else if (data.instagramUrl !== undefined && !data.socialLinks) {
        data.socialLinks = {
          ...(settings.socialLinks ? (settings.socialLinks as any).toObject?.() || settings.socialLinks : {}),
          instagram: data.instagramUrl
        };
      }

      settings = (await Setting.findByIdAndUpdate(
        settings._id,
        { $set: data },
        { new: true, runValidators: true }
      )) as ISetting;

      res.status(200).json({
        success: true,
        message: 'Website settings updated successfully',
        data: settings
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Update individual section ('business', 'hours', 'about', 'social')
  static async updateSettingsSection(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const section = req.params.section as string;
      const validator = SECTION_VALIDATORS[section];

      if (!validator) {
        res.status(400).json({
          success: false,
          message: `Unknown settings section '${section}'. Valid sections: business, hours, about, social.`
        });
        return;
      }

      let parsedData: Record<string, any>;
      try {
        parsedData = validator.parse(req.body);
      } catch (err) {
        if (err instanceof ZodError) {
          res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: err.errors.map(e => ({ field: e.path.join('.'), message: e.message }))
          });
          return;
        }
        throw err;
      }

      let settings = await getOrCreateNormalizedSettings();

      if (section === 'business' && parsedData.instagramUrl !== undefined) {
        parsedData['socialLinks.instagram'] = parsedData.instagramUrl;
      }
      if (section === 'social' && parsedData.socialLinks?.instagram !== undefined) {
        parsedData.instagramUrl = parsedData.socialLinks.instagram;
      }

      settings = (await Setting.findByIdAndUpdate(
        settings._id,
        { $set: parsedData },
        { new: true, runValidators: true }
      )) as ISetting;

      res.status(200).json({
        success: true,
        message: `${section.charAt(0).toUpperCase() + section.slice(1)} settings updated successfully`,
        data: settings
      });
    } catch (error) {
      next(error);
    }
  }
}
