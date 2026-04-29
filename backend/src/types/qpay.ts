// QPay integration types. See backend/src/services/qpayClient.ts for implementations.

export type QPayConfig = {
  username: string;
  password: string;
  invoiceCode: string;
};

// Arguments to QPayClient.createInvoice — what our backend hands to QPay.
export type QPayCreateInvoiceArgs = {
  config: QPayConfig;
  invoiceId: string;              // our internal Invoice.id (becomes sender_invoice_no)
  amount: string;                 // Prisma.Decimal serialized as string; never a JS number
  description: string;            // human-readable line item, e.g. "Tuition — Student Name"
  callbackUrl: string;            // public URL QPay should hit on payment
};

// Return shape from QPayClient.createInvoice — what we persist on Invoice.
export type QPayCreateInvoiceResult = {
  qpayInvoiceId: string;          // QPay's own invoice id, persisted to Invoice.qpayInvoiceId
  qrImage: string;                // base64 PNG (data URI form) of the QR for parent to scan
  qrText: string;                 // raw QR payload string (alternative for native QR renderers)
};

// Inbound callback payload shape. QPay sends JSON; this is what we expect.
export type QPayCallbackPayload = {
  qpay_invoice_id: string;        // matches Invoice.qpayInvoiceId
  payment_id: string;             // QPay's payment id (logged, not persisted this sprint)
  payment_status: 'PAID' | 'FAILED' | string;  // we only act on PAID
  payment_amount: string;         // verify matches Invoice.amount
  sender_invoice_no: string;      // matches Invoice.id (our internal id we sent)
};

export interface QPayClient {
  createInvoice(args: QPayCreateInvoiceArgs): Promise<QPayCreateInvoiceResult>;
}

export type QPayCallbackPersistResult = {
  paymentId: string;             // Payment.id
  invoiceStatusChanged: boolean; // true if this callback flipped invoice to PAID
};
