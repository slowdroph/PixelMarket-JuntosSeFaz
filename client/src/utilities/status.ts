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
    label: 'Aguardando pagamento',
    description:
      'Seu pagamento foi iniciado e está aguardando processamento. Ele ainda não foi aprovado.',
    tone: 'warning',
  },
  processing: {
    label: 'Pagamento em processamento',
    description:
      'Seu pagamento está em processamento. Atualize esta página para verificar o status mais recente.',
    tone: 'info',
  },
  approved: {
    label: 'Pagamento aprovado',
    description: 'Seu pagamento foi aprovado.',
    tone: 'success',
  },
  rejected: {
    label: 'Pagamento recusado',
    description:
      'Esta tentativa de pagamento foi recusada. Nenhum pagamento aprovado foi registrado para ela.',
    tone: 'danger',
  },
  cancelled: {
    label: 'Pagamento cancelado',
    description:
      'Esta tentativa de pagamento foi cancelada e não foi concluída.',
    tone: 'neutral',
  },
  failed: {
    label: 'Falha no pagamento',
    description:
      'Esta tentativa de pagamento não foi concluída. Nenhum pagamento aprovado foi registrado para ela.',
    tone: 'danger',
  },
};

const SIMULATED_PAYMENT_STATUS_DESCRIPTIONS: Record<PaymentStatus, string> = {
  pending:
    'Este pagamento simulado está aguardando processamento. Nenhum pagamento real foi efetuado.',
  processing:
    'Este pagamento simulado está em processamento. Nenhum dinheiro real está sendo movimentado.',
  approved:
    'O provedor simulado informa que este pagamento foi aprovado em ambiente de testes. Esta não é uma confirmação de pagamento real e nenhum valor foi capturado.',
  rejected:
    'Este pagamento simulado foi recusado. Nenhum pagamento real foi capturado.',
  cancelled:
    'Este pagamento simulado foi cancelado e nenhum dinheiro real foi movimentado.',
  failed:
    'Este pagamento simulado não foi concluído. Nenhum pagamento real foi registrado.',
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
    label: 'Pedido recebido',
    description:
      'Seu pedido está registrado com o total confirmado pelo PixelMarket.',
    tone: 'info',
  },
};

export const PAYMENT_NOT_STARTED_PRESENTATION: StatusPresentation = {
  label: 'Não iniciado',
  description:
    'Nenhum pagamento foi iniciado para este pedido ainda. Se você acabou de fazer o pedido, volte à finalização da compra para iniciar um pagamento.',
  tone: 'neutral',
};
