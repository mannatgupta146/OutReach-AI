import mongoose, { Schema, Document } from 'mongoose';

export interface IProfile extends Document {
  name: string;
  email: string;
  bio: string;
  targetRole?: string;
  links?: { label: string; url: string }[];
  resumeName?: string;
  resumeBase64?: string; // Stored as base64 to prevent local disk persistence issues
  resumeMimeType?: string;
  defaultSubject?: string;
  defaultTemplate?: string;
  aiRegenerateCount: number;
  lastAiRegenerateAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ProfileSchema: Schema = new Schema(
  {
    name: { type: String, default: '' },
    email: { type: String, default: '' },
    bio: { type: String, default: '' },
    targetRole: { type: String, default: '' },
    links: {
      type: [{ label: String, url: String }],
      default: [],
    },
    resumeName: { type: String, required: false },
    resumeBase64: { type: String, required: false },
    resumeMimeType: { type: String, default: 'application/pdf' },
    aiRegenerateCount: { type: Number, default: 0 },
    lastAiRegenerateAt: { type: Date, required: false },
    defaultSubject: { type: String, default: '' },
    defaultTemplate: { type: String, default: '' },
  },
  {
    timestamps: true,
  }
);

export default mongoose.models.Profile || mongoose.model<IProfile>('Profile', ProfileSchema);
