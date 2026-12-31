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

/** Public order status view: customer contact fields are not returned. */
export type PublicOrder = Omit<Order, 'customerName' | 'customerEmail'>;

export interface CreateOrderInput {
  customerName: string;
  customerEmail: string;
  productId: string;
  quantity: number;
}
