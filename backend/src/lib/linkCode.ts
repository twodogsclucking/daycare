import { randomInt } from 'crypto';

// Excludes visually ambiguous characters: 0, O, 1, I, L
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export const LINK_CODE_TTL_MINUTES = 60;

export function generateLinkCode(): string {
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += ALPHABET[randomInt(0, ALPHABET.length)];
  }
  return code;
}

export function computeExpiry(): Date {
  return new Date(Date.now() + LINK_CODE_TTL_MINUTES * 60_000);
}
