import { Request, Response, NextFunction } from 'express';
import { InstagramReel } from '../models/InstagramReel.js';

export class InstagramController {
  // Public: Get published reels
  static async getPublicReels(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const reels = await InstagramReel.find({ isPublished: true })
        .select('-displayOrder')
        .sort({ createdAt: -1, _id: -1 })
        .lean();
      res.status(200).json({
        success: true,
        count: reels.length,
        data: reels
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Get all reels
  static async getAdminReels(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const reels = await InstagramReel.find()
        .select('-displayOrder')
        .sort({ createdAt: -1, _id: -1 })
        .lean();
      res.status(200).json({
        success: true,
        count: reels.length,
        data: reels
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Create reel
  static async createReel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = req.body;
      const reel = await InstagramReel.create(data);

      res.status(201).json({
        success: true,
        message: 'Instagram reel added successfully',
        data: reel
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Update reel
  static async updateReel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const data = req.body;

      const updated = await InstagramReel.findByIdAndUpdate(id, data, { new: true });
      if (!updated) {
        res.status(404).json({ success: false, message: 'Instagram reel not found' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Instagram reel updated successfully',
        data: updated
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Delete reel
  static async deleteReel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const reel = await InstagramReel.findByIdAndDelete(id);

      if (!reel) {
        res.status(404).json({ success: false, message: 'Instagram reel not found' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Instagram reel deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }
}
