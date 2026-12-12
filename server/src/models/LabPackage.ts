import mongoose, { Schema, Document } from 'mongoose';

export interface ILabPackage extends Document {
  name: string;
  slug: string;
  description: string;
  price: number;
  offerPrice?: number | null;
  tests: string[];
  image?: {
    url: string;
    publicId?: string;
  };
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const LabPackageSchema: Schema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: '', trim: true },
    price: { type: Number, required: true, min: 0, default: 0 },
    offerPrice: { type: Number, min: 0, default: null },
    tests: [{ type: String, trim: true }],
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

LabPackageSchema.index({ isPublished: 1, createdAt: -1 });

export const LabPackage = mongoose.model<ILabPackage>('LabPackage', LabPackageSchema);
