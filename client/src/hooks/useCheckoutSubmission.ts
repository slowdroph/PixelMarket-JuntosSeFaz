import { useCallback, useRef, useState } from 'react';
import { ApiError } from '../services/apiClient';
import { createOrder } from '../services/ordersApi';
import { createPayment } from '../services/paymentsApi';
import type { Order } from '../types/order';
import { getValidationDetailsMessage } from '../utilities/errors';
import type { CheckoutFormValues } from '../utilities/validation';

export type CheckoutStage =
  | 'idle'
  | 'creating-order'
  | 'starting-payment'
  | 'retrying-payment';

export interface CheckoutSubmission {
  createdOrder: Order | null;
  isSubmitting: boolean;
  stage: CheckoutStage;
  error: string | null;
  completedOrderId: string | null;
  submitOrder: (values: CheckoutFormValues) => Promise<void>;
  retryPayment: () => Promise<void>;
}

function describePaymentFailure(error: unknown): string {
  const prefix =
    'Seu pedido foi criado, mas não foi possível iniciar o pagamento.';

  if (error instanceof ApiError) {
    if (error.status === 0) {
      return `${prefix} Verifique sua conexão e tente novamente.`;
    }

    return `${prefix} ${error.message}`;
  }

  return `${prefix} Tente novamente.`;
}

export function useCheckoutSubmission(productId: string): CheckoutSubmission {
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stage, setStage] = useState<CheckoutStage>('idle');
  const [error, setError] = useState<string | null>(null);
  const [completedOrderId, setCompletedOrderId] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const startPaymentForOrder = useCallback(
    async (orderId: string, isRetry: boolean): Promise<void> => {
      setStage(isRetry ? 'retrying-payment' : 'starting-payment');

      try {
        await createPayment(orderId);
        setCompletedOrderId(orderId);
      } catch (paymentError: unknown) {
        // Já existe um pagamento ativo para este pedido, então ele está
        // pronto para ser consultado na página de status.
        if (
          paymentError instanceof ApiError &&
          paymentError.code === 'PAYMENT_ALREADY_EXISTS'
        ) {
          setCompletedOrderId(orderId);
          return;
        }

        setError(describePaymentFailure(paymentError));
      }
    },
    [],
  );

  const submitOrder = useCallback(
    async (values: CheckoutFormValues): Promise<void> => {
      if (inFlightRef.current) {
        return;
      }

      inFlightRef.current = true;
      setIsSubmitting(true);
      setError(null);
      setStage('creating-order');

      let order: Order;

      try {
        // Apenas os dados do cliente, a referência do produto e a quantidade
        // são enviados. Preços, totais, moeda e status sempre vêm da API.
        order = await createOrder({
          customerName: values.customerName.trim(),
          customerEmail: values.customerEmail.trim(),
          productId,
          quantity: 1,
        });
      } catch (orderError: unknown) {
        setError(
          getValidationDetailsMessage(
            orderError,
            'Não foi possível criar seu pedido. Tente novamente.',
          ),
        );
        setStage('idle');
        setIsSubmitting(false);
        inFlightRef.current = false;
        return;
      }

      setCreatedOrder(order);
      await startPaymentForOrder(order.id, false);
      setStage('idle');
      setIsSubmitting(false);
      inFlightRef.current = false;
    },
    [productId, startPaymentForOrder],
  );

  const retryPayment = useCallback(async (): Promise<void> => {
    if (inFlightRef.current || createdOrder === null) {
      return;
    }

    inFlightRef.current = true;
    setIsSubmitting(true);
    setError(null);
    await startPaymentForOrder(createdOrder.id, true);
    setStage('idle');
    setIsSubmitting(false);
    inFlightRef.current = false;
  }, [createdOrder, startPaymentForOrder]);

  return {
    createdOrder,
    isSubmitting,
    stage,
    error,
    completedOrderId,
    submitOrder,
    retryPayment,
  };
}
