import type { OrderStatus } from '../types/order';
import type { PaymentStatus } from '../types/payment';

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
