import type { CreateOrderInput, Order, PublicOrder } from '../types/order';
import { request } from './apiClient';

export function createOrder(input: CreateOrderInput): Promise<Order> {
  return request<Order>('/api/orders', {
    method: 'POST',
    body: input,
  });
}

export function getOrderById(id: string): Promise<PublicOrder> {
  return request<PublicOrder>(`/api/orders/${encodeURIComponent(id)}`);
}
