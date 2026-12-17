import mongoose, { Schema, Document } from 'mongoose';

export interface IResumeTemplate {
  id: string;
  name: string;
  roleCategory: string; // e.g. "Backend", "Frontend", "Fullstack", "DevOps", "Data", "AI/ML", "Mobile"
  subject?: string;
  template?: string; // Full role-specific email template body
  resumeName?: string;
  resumeBase64?: string;
  resumeMimeType?: string;
  bioHook?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface IProfile extends Document {
  name: string;
  email: string;
  phone?: string;
  phoneCountryCode?: string;
  phoneNumber?: string;
  bio: string;
  targetRole?: string;
  links?: { label: string; url: string }[];
  resumeName?: string;
  resumeBase64?: string;
  resumeMimeType?: string;
  resumeTemplates?: IResumeTemplate[];
  defaultSubject?: string;
  defaultTemplate?: string;
  aiRegenerateCount: number;
  lastAiRegenerateAt?: Date;
  gmailRefreshToken?: string;
  authProvider?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ProfileSchema: Schema = new Schema(
  {
    name: { type: String, default: '' },
    email: { type: String, default: '' },
    phone: { type: String, default: '' },
    phoneCountryCode: { type: String, default: '+91' },
    phoneNumber: { type: String, default: '' },
    bio: { type: String, default: '' },
    targetRole: { type: String, default: '' },
    links: {
      type: [{ label: String, url: String }],
      default: [],
    },
    resumeName: { type: String, required: false },
    resumeBase64: { type: String, required: false },
    resumeMimeType: { type: String, default: 'application/pdf' },
    resumeTemplates: {
      type: [
        {
          id: { type: String },
          name: { type: String, default: '' },
          roleCategory: { type: String, default: '' },
          subject: { type: String, default: '' },
          template: { type: String, default: '' },
          resumeName: { type: String, default: '' },
          resumeBase64: { type: String, default: '' },
          resumeMimeType: { type: String, default: 'application/pdf' },
          bioHook: { type: String, default: '' },
          createdAt: { type: String, default: '' },
          updatedAt: { type: String, default: '' },
        }
      ],
      default: [],
    },
    aiRegenerateCount: { type: Number, default: 0 },
    lastAiRegenerateAt: { type: Date, required: false },
    defaultSubject: { type: String, default: '' },
    defaultTemplate: { type: String, default: '' },
    gmailRefreshToken: { type: String, default: 'connected_oauth_token' },
    authProvider: { type: String, default: 'google' },
  },
  {
    timestamps: true,
  }
);

if (mongoose.models && mongoose.models.Profile) {
  delete mongoose.models.Profile;
}

export default mongoose.models.Profile || mongoose.model<IProfile>('Profile', ProfileSchema);
