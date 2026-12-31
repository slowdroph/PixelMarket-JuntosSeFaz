export type PaymentStatus =
  | 'pending'
  | 'processing'
  | 'approved'
  | 'rejected'
  | 'cancelled'
  | 'failed';

export type PaymentProvider = 'manual' | 'mock' | 'juntos-se-faz';

export type ProviderEnvironment = 'staging' | 'mock';

export interface PaymentInstructions {
  method: 'pix';
  code: string;
  payable: boolean;
}

export interface Payment {
  id: string;
  orderId: string;
  provider: PaymentProvider;
  providerTransactionId: string | null;
  providerEnvironment: ProviderEnvironment | null;
  simulated: boolean;
  instructions: PaymentInstructions | null;
  amount: number;
  currency: string;
  status: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}
