import mongoose, { Schema, Document } from 'mongoose';

export interface IProfile extends Document {
  name: string;
  email: string;
  bio: string;
  resumeName?: string;
  resumeBase64?: string; // Stored as base64 to prevent local disk persistence issues
  resumeMimeType?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ProfileSchema: Schema = new Schema(
  {
    name: { type: String, default: '' },
    email: { type: String, default: '' },
    bio: { type: String, default: '' },
    resumeName: { type: String, required: false },
    resumeBase64: { type: String, required: false },
    resumeMimeType: { type: String, default: 'application/pdf' },
  },
  {
    timestamps: true,
  }
);

export default mongoose.models.Profile || mongoose.model<IProfile>('Profile', ProfileSchema);
