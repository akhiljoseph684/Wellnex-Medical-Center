import { cloudinary } from '../config/cloudinary.js';
import { ENV } from '../config/env.js';

export interface UploadSignatureResponse {
  timestamp: number;
  signature: string;
  apiKey: string;
  cloudName: string;
  folder: string;
}

function isPlaceholder(val: string): boolean {
  return !val || val.startsWith('your_');
}

export class CloudinaryService {
  static isConfigured(): boolean {
    return (
      !isPlaceholder(ENV.CLOUDINARY_CLOUD_NAME) &&
      !isPlaceholder(ENV.CLOUDINARY_API_KEY) &&
      !isPlaceholder(ENV.CLOUDINARY_API_SECRET)
    );
  }

  /**
   * Generates a secure signature for direct signed client uploads
   */
  static generateUploadSignature(folder: string = 'wellnex'): UploadSignatureResponse {
    if (!this.isConfigured()) {
      const err: any = new Error(
        'Cloudinary is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in the backend .env file.'
      );
      err.statusCode = 503;
      err.code = 'CLOUDINARY_NOT_CONFIGURED';
      throw err;
    }

    const sanitizedFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, '') || 'wellnex';
    const timestamp = Math.round(Date.now() / 1000);
    const paramsToSign = {
      folder: sanitizedFolder,
      timestamp
    };

    const signature = cloudinary.utils.api_sign_request(paramsToSign, ENV.CLOUDINARY_API_SECRET);

    return {
      timestamp,
      signature,
      apiKey: ENV.CLOUDINARY_API_KEY,
      cloudName: ENV.CLOUDINARY_CLOUD_NAME,
      folder: sanitizedFolder
    };
  }

  /**
   * Securely deletes an image asset from Cloudinary using its public ID
   */
  static async deleteAsset(publicId: string): Promise<boolean> {
    if (!publicId || !this.isConfigured()) {
      return false;
    }

    try {
      const result = await cloudinary.uploader.destroy(publicId);
      return result.result === 'ok' || result.result === 'not found';
    } catch (error) {
      console.error('[Cloudinary Deletion Error]:', error);
      return false;
    }
  }
}
