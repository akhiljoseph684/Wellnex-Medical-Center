import { Request, Response, NextFunction } from 'express';
import { CloudinaryService } from '../services/cloudinary.service.js';

export class MediaController {
  static async getStatus(req: Request, res: Response): Promise<void> {
    res.status(200).json({
      success: true,
      data: {
        configured: CloudinaryService.isConfigured()
      }
    });
  }

  static async getSignature(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const folder = (req.query.folder as string) || 'wellnex';
      const signatureData = CloudinaryService.generateUploadSignature(folder);

      res.status(200).json({
        success: true,
        data: signatureData
      });
    } catch (error: any) {
      const status = error.statusCode || 500;
      res.status(status).json({
        success: false,
        code: error.code || 'CLOUDINARY_ERROR',
        message: error.message || 'Failed to generate upload signature'
      });
    }
  }

  static async deleteAsset(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { publicId } = req.body;
      if (!publicId) {
        res.status(400).json({ success: false, message: 'publicId is required' });
        return;
      }

      if (!CloudinaryService.isConfigured()) {
        res.status(503).json({
          success: false,
          code: 'CLOUDINARY_NOT_CONFIGURED',
          message: 'Cloudinary is not configured on the server.'
        });
        return;
      }

      const deleted = await CloudinaryService.deleteAsset(publicId);
      res.status(200).json({
        success: true,
        message: deleted ? 'Asset deleted successfully' : 'Asset could not be removed from Cloudinary'
      });
    } catch (error) {
      next(error);
    }
  }
}
