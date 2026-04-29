// Env vars used by this module:
//   QPAY_MODE         — 'stub' (default) or 'real'. Dev/test/smoke always run with 'stub'.
//   QPAY_CALLBACK_URL — absolute URL QPay will POST to on payment. Used by callers, not here.

import type {
  QPayClient,
  QPayCreateInvoiceArgs,
  QPayCreateInvoiceResult,
} from '../types/qpay';

// Deterministic stub for dev + test. Never calls the network.
// Output is a function of inputs so smoke tests can assert exact shapes.
export class QPayStubClient implements QPayClient {
  async createInvoice(args: QPayCreateInvoiceArgs): Promise<QPayCreateInvoiceResult> {
    return {
      qpayInvoiceId: `stub-qpay-${args.invoiceId}`,
      qrImage: `data:image/png;base64,STUB_QR_FOR_${args.invoiceId}`,
      qrText: `stub-qr-text-${args.invoiceId}-amount-${args.amount}`,
    };
  }
}

// Real implementation — Sprint 14 lands the shape, Sprint 15 will exercise it against sandbox.
// MUST NOT be constructed when QPAY_MODE !== 'real'. The factory below enforces this.
export class QPayRealClient implements QPayClient {
  async createInvoice(_args: QPayCreateInvoiceArgs): Promise<QPayCreateInvoiceResult> {
    // Sprint 15 will fill this in: POST to https://merchant.qpay.mn/v2/auth/token, then POST
    // to https://merchant.qpay.mn/v2/invoice with Bearer token + args.config.invoiceCode,
    // args.invoiceId as sender_invoice_no, etc.
    throw new Error('QPayRealClient.createInvoice not implemented — unblocked by sandbox credential acquisition');
  }
}

// Factory — single source of truth for mode selection.
// Reads process.env.QPAY_MODE once, defaults to 'stub'.
export function getQPayClient(): QPayClient {
  const mode = process.env['QPAY_MODE'] ?? 'stub';
  if (mode === 'real') return new QPayRealClient();
  if (mode === 'stub') return new QPayStubClient();
  throw new Error(`Invalid QPAY_MODE: ${mode}. Must be 'real' or 'stub'.`);
}
