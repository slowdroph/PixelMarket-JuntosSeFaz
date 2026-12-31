export const PAYMENT_STATUSES = [
  'pending',
  'processing',
  'approved',
  'rejected',
  'cancelled',
  'failed',
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const ACTIVE_PAYMENT_STATUSES = [
  'pending',
  'processing',
  'approved',
] as const satisfies readonly PaymentStatus[];

export const PAYMENT_PROVIDERS = ['manual'] as const;

export type PaymentProviderName = (typeof PAYMENT_PROVIDERS)[number];

const ALLOWED_PAYMENT_TRANSITIONS: Record<
  PaymentStatus,
  readonly PaymentStatus[]
> = {
  pending: ['processing', 'cancelled', 'failed'],
  processing: ['approved', 'rejected', 'cancelled', 'failed'],
  approved: [],
  rejected: [],
  cancelled: [],
  failed: [],
};

export function canTransitionPaymentStatus(
  from: PaymentStatus,
  to: PaymentStatus,
): boolean {
  return ALLOWED_PAYMENT_TRANSITIONS[from].includes(to);
}
