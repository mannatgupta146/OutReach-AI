import mongoose, { Schema, Document } from 'mongoose';

export interface IContact extends Document {
  name?: string;
  email: string;
  company?: string;
  role?: string;
  rawContext?: string;
  status: 'extracted' | 'generating' | 'generated' | 'sending' | 'sent' | 'failed';
  subject?: string;
  body?: string;
  idempotencyKey?: string;
  lastSentIdempotencyKey?: string;
  messageId?: string;
  sendAttempts: number;
  sentAt?: Date;
  generatedAt?: Date;
  extractedAt?: Date;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ContactSchema: Schema = new Schema(
  {
    name: { type: String, required: false },
    email: { type: String, required: true, unique: true, index: true },
    company: { type: String, required: false },
    role: { type: String, required: false },
    rawContext: { type: String, required: false },
    status: {
      type: String,
      enum: ['extracted', 'generating', 'generated', 'sending', 'sent', 'failed'],
      default: 'extracted',
    },
    subject: { type: String, required: false },
    body: { type: String, required: false },
    idempotencyKey: { type: String, required: false, index: true },
    lastSentIdempotencyKey: { type: String, required: false, index: true },
    messageId: { type: String, required: false },
    sendAttempts: { type: Number, default: 0 },
    sentAt: { type: Date, required: false },
    generatedAt: { type: Date, required: false },
    extractedAt: { type: Date, required: false },
    error: { type: String, required: false },
  },
  {
    timestamps: true,
  }
);

// Prevent compiled model re-definition in Next.js development HMR
export default mongoose.models.Contact || mongoose.model<IContact>('Contact', ContactSchema);
