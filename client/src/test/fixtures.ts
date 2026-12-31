import type { Order, PublicOrder } from '../types/order';
import type { Payment, PaymentStatus } from '../types/payment';
import type { Product } from '../types/product';

export const PRODUCT_ID = '64b7f0c2a1b2c3d4e5f60718';
export const SECOND_PRODUCT_ID = '64b7f0c2a1b2c3d4e5f60720';
export const ORDER_ID = '64b7f0c2a1b2c3d4e5f60719';
export const PAYMENT_ID = '64b7f0c2a1b2c3d4e5f6071a';
export const SECOND_PAYMENT_ID = '64b7f0c2a1b2c3d4e5f6071b';

const CREATED_AT = '2026-01-01T12:00:00.000Z';

export function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: PRODUCT_ID,
    name: 'Creator UI Kit',
    slug: 'creator-ui-kit',
    description:
      'A complete Figma library with 120 ready-to-use components, design tokens and page templates.',
    price: 4900,
    currency: 'USD',
    imageUrl: 'https://example.com/creator-ui-kit.jpg',
    category: 'UI Kits & Templates',
    isActive: true,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...overrides,
  };
}

export function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: ORDER_ID,
    customerName: 'Ada Lovelace',
    customerEmail: 'ada@example.com',
    productId: PRODUCT_ID,
    quantity: 1,
    unitPrice: 4900,
    totalAmount: 4900,
    currency: 'USD',
    status: 'pending',
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...overrides,
  };
}

export function makePublicOrder(
  overrides: Partial<PublicOrder> = {},
): PublicOrder {
  return {
    id: ORDER_ID,
    productId: PRODUCT_ID,
    quantity: 1,
    unitPrice: 4900,
    totalAmount: 4900,
    currency: 'USD',
    status: 'pending',
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...overrides,
  };
}

export function makePayment(
  status: PaymentStatus = 'pending',
  overrides: Partial<Payment> = {},
): Payment {
  return {
    id: PAYMENT_ID,
    orderId: ORDER_ID,
    provider: 'mock',
    providerTransactionId: `mock_${PAYMENT_ID}`,
    providerEnvironment: 'mock',
    simulated: true,
    instructions: {
      method: 'pix',
      code: `MOCK_PIX_NOT_PAYABLE_${PAYMENT_ID}`,
      payable: false,
    },
    amount: 4900,
    currency: 'USD',
    status,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...overrides,
  };
}
