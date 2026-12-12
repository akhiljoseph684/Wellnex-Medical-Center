import mongoose, { Schema, Document } from 'mongoose';

export interface IFacility extends Document {
  name: string;
  slug: string;
  description: string;
  image?: {
    url: string;
    publicId?: string;
  };
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const FacilitySchema: Schema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: '', trim: true },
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

FacilitySchema.index({ isPublished: 1, createdAt: -1 });

export const Facility = mongoose.model<IFacility>('Facility', FacilitySchema);
