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

export const CONFIGURED_PAYMENT_PROVIDERS = [
  'mock',
  'juntos-se-faz',
] as const;

export type ConfiguredPaymentProviderName =
  (typeof CONFIGURED_PAYMENT_PROVIDERS)[number];

// "manual" é mantido como chave legada de provedor para pagamentos criados antes
// da integração com gateway. Novos pagamentos sempre usam o provedor configurado.
export const PAYMENT_PROVIDERS = [
  'manual',
  ...CONFIGURED_PAYMENT_PROVIDERS,
] as const;

export type PaymentProviderName = (typeof PAYMENT_PROVIDERS)[number];

export const PROVIDER_ENVIRONMENTS = ['staging', 'mock'] as const;

export type ProviderEnvironment = (typeof PROVIDER_ENVIRONMENTS)[number];

export const PAYMENT_INSTRUCTION_METHODS = ['pix'] as const;

export type PaymentInstructionMethod =
  (typeof PAYMENT_INSTRUCTION_METHODS)[number];

export interface PaymentInstructions {
  method: PaymentInstructionMethod;
  code: string;
  payable: boolean;
}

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
