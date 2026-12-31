import type { OrderStatus } from '../types/order';
import type { Payment, PaymentStatus } from '../types/payment';

export type StatusTone =
  | 'neutral'
  | 'info'
  | 'warning'
  | 'success'
  | 'danger';

export interface StatusPresentation {
  label: string;
  description: string;
  tone: StatusTone;
}

export const PAYMENT_STATUS_PRESENTATION: Record<
  PaymentStatus,
  StatusPresentation
> = {
  pending: {
    label: 'Awaiting payment',
    description:
      'Your payment has been started and is waiting to be processed. It has not been approved yet.',
    tone: 'warning',
  },
  processing: {
    label: 'Payment processing',
    description:
      'Your payment is being processed. Refresh this page to check for the latest status.',
    tone: 'info',
  },
  approved: {
    label: 'Payment approved',
    description: 'Your payment has been approved.',
    tone: 'success',
  },
  rejected: {
    label: 'Payment rejected',
    description:
      'This payment attempt was rejected. No approved payment was recorded for it.',
    tone: 'danger',
  },
  cancelled: {
    label: 'Payment cancelled',
    description:
      'This payment attempt was cancelled and was not completed.',
    tone: 'neutral',
  },
  failed: {
    label: 'Payment failed',
    description:
      'This payment attempt did not go through. No approved payment was recorded for it.',
    tone: 'danger',
  },
};

const SIMULATED_PAYMENT_STATUS_DESCRIPTIONS: Record<PaymentStatus, string> = {
  pending:
    'This simulated payment is waiting to be processed. No real payment has been made.',
  processing:
    'This simulated payment is being processed. No real money is moving.',
  approved:
    'The simulated provider reports this payment has been approved in a test environment. This is not a real payment confirmation and no money was captured.',
  rejected:
    'This simulated payment was rejected. No real payment was captured.',
  cancelled:
    'This simulated payment was cancelled and no real money moved.',
  failed:
    'This simulated payment did not go through. No real payment was recorded.',
};

export function isSimulatedPayment(payment: Payment): boolean {
  return payment.simulated || payment.providerEnvironment !== null;
}

export function getPaymentPresentation(
  payment: Payment | null,
): StatusPresentation {
  if (payment === null) {
    return PAYMENT_NOT_STARTED_PRESENTATION;
  }

  const presentation = PAYMENT_STATUS_PRESENTATION[payment.status];

  if (!isSimulatedPayment(payment)) {
    return presentation;
  }

  return {
    ...presentation,
    description: SIMULATED_PAYMENT_STATUS_DESCRIPTIONS[payment.status],
  };
}

export const ORDER_STATUS_PRESENTATION: Record<
  OrderStatus,
  StatusPresentation
> = {
  pending: {
    label: 'Order received',
    description:
      'Your order is recorded with the total confirmed by PixelMarket.',
    tone: 'info',
  },
};

export const PAYMENT_NOT_STARTED_PRESENTATION: StatusPresentation = {
  label: 'Not started',
  description:
    'No payment has been started for this order yet. If you just placed the order, return to checkout to start a payment.',
  tone: 'neutral',
};
