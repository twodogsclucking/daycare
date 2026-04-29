import type { QPayConfig } from '../types/qpay';

// Pure, sync validator. Returns a typed QPayConfig or null.
// Never throws. Never logs. Never hits the DB.
export function parseQPayConfig(raw: unknown): QPayConfig | null {
  if (raw === null || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r['username'] !== 'string' || r['username'].length === 0) return null;
  if (typeof r['password'] !== 'string' || r['password'].length === 0) return null;
  if (typeof r['invoiceCode'] !== 'string' || r['invoiceCode'].length === 0) return null;
  return {
    username: r['username'],
    password: r['password'],
    invoiceCode: r['invoiceCode'],
  };
}
