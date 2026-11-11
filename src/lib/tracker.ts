import fs from 'fs';
import path from 'path';
import Contact from '@/models/Contact';
import connectDB from '@/lib/db';
import { getContactEffectiveTime } from '@/lib/roleUtils';

export async function updateOutboundStatusMarkdown() {
  try {
    await connectDB();
    const contacts = await Contact.find({}).sort({ generatedAt: -1, sentAt: -1, extractedAt: -1, updatedAt: -1, createdAt: -1 });
    
    const total = contacts.length;
    const sent = contacts.filter(c => c.status === 'sent').length;
    const failed = contacts.filter(c => c.status === 'failed').length;
    const generated = contacts.filter(c => c.status === 'generated').length;
    const extracted = contacts.filter(c => c.status === 'extracted').length;

    let content = `# Outbound Outreach Status Tracker

This file is automatically updated in real-time by the OutReach AI agent server. Open it in your editor to track the live progress of your job application outreach campaigns.

## 📊 Summary Metrics
- **Total Leads Extracted**: ${total}
- **Successfully Sent**: ${sent}
- **Failed / Error Out**: ${failed}
- **Personalized Drafts (Pending Send)**: ${generated}
- **Raw Leads (Pending AI Draft)**: ${extracted}

---

## 📬 Outbound Delivery Checklist

`;

    if (contacts.length === 0) {
      content += `*No leads found in the database. Upload a recruiter PDF on the Dashboard to get started.*\n`;
    } else {
      content += `### 1. Sent Emails (${sent})\n`;
      const sentContacts = contacts.filter(c => c.status === 'sent');
      if (sentContacts.length === 0) {
        content += `*No emails have been sent yet.*\n`;
      } else {
        for (const c of sentContacts) {
          content += `- [x] **${c.company || 'Direct Opportunity'}** (${c.name || 'Hiring Manager'}) - Role: *${c.role || 'Not Inferred'}* - Email: \`${c.email}\` - Sent at: ${c.sentAt ? new Date(c.sentAt).toLocaleString() : 'N/A'}\n`;
        }
      }

      content += `\n### 2. Failed Sends (${failed})\n`;
      const failedContacts = contacts.filter(c => c.status === 'failed');
      if (failedContacts.length === 0) {
        content += `*No failed delivery attempts recorded.*\n`;
      } else {
        for (const c of failedContacts) {
          content += `- [ ] ❌ **${c.company || 'Direct Opportunity'}** (${c.name || 'Hiring Manager'}) - Role: *${c.role || 'Not Inferred'}* - Email: \`${c.email}\` - **Error**: \`${c.error || 'Google delivery failure'}\`\n`;
        }
      }

      content += `\n### 3. Pending Outbound Drafts (${generated})\n`;
      const generatedContacts = contacts
        .filter(c => c.status === 'generated')
        .sort((a, b) => getContactEffectiveTime(b) - getContactEffectiveTime(a));
      if (generatedContacts.length === 0) {
        content += `*No personalized drafts ready to send. Click "Generate" in the composer console.*\n`;
      } else {
        for (const c of generatedContacts) {
          content += `- [ ] 📝 **${c.company || 'Direct Opportunity'}** (${c.name || 'Hiring Manager'}) - Role: *${c.role || 'Not Inferred'}* - Email: \`${c.email}\` - *Draft Ready*\n`;
        }
      }

      content += `\n### 4. Raw Leads Pending AI Personalization (${extracted})\n`;
      const extractedContacts = contacts
        .filter(c => c.status === 'extracted')
        .sort((a, b) => getContactEffectiveTime(b) - getContactEffectiveTime(a));
      if (extractedContacts.length === 0) {
        content += `*All leads have been drafted or processed.*\n`;
      } else {
        for (const c of extractedContacts) {
          content += `- [ ] 🔍 **${c.company || 'Direct Opportunity'}** (${c.name || 'Hiring Manager'}) - Role: *${c.role || 'Not Inferred'}* - Email: \`${c.email}\` - Raw extracted lead (Awaiting AI draft generation)\n`;
        }
      }
    }

    const filePath = path.join(process.cwd(), 'OutboundStatus.md');
    fs.writeFileSync(filePath, content, 'utf8');
    console.log('OutboundStatus.md updated successfully.');
  } catch (err) {
    console.error('Failed to update OutboundStatus.md:', err);
  }
}
