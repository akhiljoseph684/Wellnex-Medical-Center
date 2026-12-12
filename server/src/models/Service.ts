import mongoose, { Schema, Document } from 'mongoose';

export interface IService extends Document {
  name: string;
  slug: string;
  description: string;
  icon: string;
  image: {
    url: string;
    publicId?: string;
  };
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ServiceSchema: Schema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: '', trim: true },
    icon: { type: String, default: 'stethoscope', trim: true },
    image: {
      url: { type: String, default: '' },
      publicId: { type: String, default: '' }
    },
    isPublished: { type: Boolean, default: true }
  },
  {
    timestamps: true
  }
);

ServiceSchema.index({ isPublished: 1, createdAt: -1 });

export const Service = mongoose.model<IService>('Service', ServiceSchema);
