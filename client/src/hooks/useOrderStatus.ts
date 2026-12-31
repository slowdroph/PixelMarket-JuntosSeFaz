import { useCallback, useEffect, useState } from 'react';
import { getOrderById } from '../services/ordersApi';
import { getPaymentsByOrderId } from '../services/paymentsApi';
import type { PublicOrder } from '../types/order';
import type { Payment } from '../types/payment';

export interface OrderStatusResource {
  order: PublicOrder | null;
  payments: Payment[];
  isLoading: boolean;
  orderError: unknown;
  paymentsError: unknown;
  reload: () => void;
}

export function useOrderStatus(orderId: string): OrderStatusResource {
  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [orderError, setOrderError] = useState<unknown>(null);
  const [paymentsError, setPaymentsError] = useState<unknown>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadStatus(): Promise<void> {
      const [orderResult, paymentsResult] = await Promise.allSettled([
        getOrderById(orderId),
        getPaymentsByOrderId(orderId),
      ]);

      if (cancelled) {
        return;
      }

      if (orderResult.status === 'fulfilled') {
        setOrder(orderResult.value);
        setOrderError(null);
      } else {
        setOrderError(orderResult.reason);
      }

      if (paymentsResult.status === 'fulfilled') {
        setPayments(paymentsResult.value);
        setPaymentsError(null);
      } else {
        setPaymentsError(paymentsResult.reason);
      }

      setIsLoading(false);
    }

    void loadStatus();

    return () => {
      cancelled = true;
    };
  }, [orderId, reloadToken]);

  const reload = useCallback(() => {
    setIsLoading(true);
    setOrderError(null);
    setPaymentsError(null);
    setReloadToken((token) => token + 1);
  }, []);

  return {
    order,
    payments,
    isLoading,
    orderError,
    paymentsError,
    reload,
  };
}
