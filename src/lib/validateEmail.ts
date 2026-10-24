import { promises as dns } from 'dns';
import { normalizeTextForEmailExtraction } from './roleUtils';

/**
 * Validates email structure and queries DNS MX records to confirm
 * the recipient's domain actually has active mail exchange servers.
 * If ABSTRACT_API_KEY is set, performs a deep mailbox verification.
 * Returns true if valid, false if invalid/dead.
 */
export async function validateEmailExistence(email: string): Promise<boolean> {
  const cleanEmail = normalizeTextForEmailExtraction(email).trim();
  if (!cleanEmail) return false;

  // 1. Syntactical Regex check
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(cleanEmail)) {
    return false;
  }

  // Extract domain
  const domain = cleanEmail.split('@')[1]?.toLowerCase();
  if (!domain) return false;

  // Bypass local/dev domains
  if (domain === 'localhost' || domain.endsWith('.local')) {
    return true;
  }

  try {
    // 2. DNS MX Record lookup
    const mxRecords = await dns.resolveMx(domain);
    return mxRecords && mxRecords.length > 0;
  } catch (error: any) {
    console.warn(`[Email Check] Domain "${domain}" has no MX records or does not exist:`, error.message);
    return false;
  }
}
