export type OrderStatus = 'pending';

export interface Order {
  id: string;
  customerName: string;
  customerEmail: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  currency: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

/** Visão pública de status do pedido: os campos de contato do cliente não são retornados. */
export type PublicOrder = Omit<Order, 'customerName' | 'customerEmail'>;

export interface CreateOrderInput {
  customerName: string;
  customerEmail: string;
  productId: string;
  quantity: number;
}
