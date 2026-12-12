import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IAdminSession extends Document {
  adminId: Types.ObjectId;
  tokenHash: string;
  familyId: string;
  userAgent: string;
  ipAddress: string;
  expiresAt: Date;
  revokedAt?: Date | null;
  replacedByTokenHash?: string | null;
  lastUsedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AdminSessionSchema: Schema = new Schema(
  {
    adminId: { type: Schema.Types.ObjectId, ref: 'Admin', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true, index: true },
    familyId: { type: String, required: true, index: true },
    userAgent: { type: String, default: '' },
    ipAddress: { type: String, default: '' },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    replacedByTokenHash: { type: String, default: null },
    lastUsedAt: { type: Date, default: () => new Date() }
  },
  {
    timestamps: true
  }
);

// MongoDB TTL index automatically purges expired sessions
AdminSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AdminSession = mongoose.model<IAdminSession>('AdminSession', AdminSessionSchema);
