import mongoose, { Schema, Document } from 'mongoose';

export interface IInstagramReel extends Document {
  instagramUrl: string;
  title?: string;
  caption?: string;
  thumbnail?: string;
  videoUrl?: {
    url: string;
    publicId?: string;
  };
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const InstagramReelSchema: Schema = new Schema(
  {
    instagramUrl: { type: String, required: true, trim: true },
    title: { type: String, default: '', trim: true },
    caption: { type: String, default: '', trim: true },
    thumbnail: { type: String, default: '', trim: true },
    videoUrl: {
      url: { type: String, default: '' },
      publicId: { type: String, default: '' }
    },
    isPublished: { type: Boolean, default: true }
  },
  {
    timestamps: true
  }
);

InstagramReelSchema.index({ isPublished: 1, createdAt: -1 });

export const InstagramReel = mongoose.model<IInstagramReel>('InstagramReel', InstagramReelSchema);
