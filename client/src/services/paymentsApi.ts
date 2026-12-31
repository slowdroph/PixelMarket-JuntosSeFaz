import type { Payment } from '../types/payment';
import { request } from './apiClient';

export function createPayment(orderId: string): Promise<Payment> {
  return request<Payment>('/api/payments', {
    method: 'POST',
    body: { orderId },
  });
}

export function getPaymentsByOrderId(orderId: string): Promise<Payment[]> {
  return request<Payment[]>(
    `/api/payments?orderId=${encodeURIComponent(orderId)}`,
  );
}
