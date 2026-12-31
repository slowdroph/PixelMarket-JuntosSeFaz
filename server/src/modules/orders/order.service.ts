import { AppError } from '../../common/errors.js';
import { ProductModel } from '../products/product.model.js';
import {
  OrderModel,
  type OrderDocument,
  type OrderStatus,
} from './order.model.js';
import type { CreateOrderInput } from './order.schemas.js';

export interface OrderDto {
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

export type PublicOrderDto = Omit<
  OrderDto,
  'customerName' | 'customerEmail'
>;

export function toOrderDto(order: OrderDocument): OrderDto {
  return {
    id: order._id.toString(),
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    productId: order.product.toString(),
    quantity: order.quantity,
    unitPrice: order.unitPrice,
    totalAmount: order.totalAmount,
    currency: order.currency,
    status: order.status,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}

export function toPublicOrderDto(order: OrderDocument): PublicOrderDto {
  return {
    id: order._id.toString(),
    productId: order.product.toString(),
    quantity: order.quantity,
    unitPrice: order.unitPrice,
    totalAmount: order.totalAmount,
    currency: order.currency,
    status: order.status,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}

export async function createOrder(input: CreateOrderInput): Promise<OrderDto> {
  const product = await ProductModel.findById(input.productId).exec();

  if (product === null) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Produto não encontrado.');
  }

  if (!product.isActive) {
    throw new AppError(
      409,
      'PRODUCT_INACTIVE',
      'O produto não está disponível para compra.',
    );
  }

  // Preços e totais são sempre derivados do produto persistido.
  const totalAmount = product.price * input.quantity;

  if (!Number.isSafeInteger(totalAmount)) {
    throw new AppError(
      400,
      'ORDER_TOTAL_OUT_OF_RANGE',
      'O total do pedido excede o intervalo suportado.',
    );
  }

  const order = await OrderModel.create({
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    product: product._id,
    quantity: input.quantity,
    unitPrice: product.price,
    totalAmount,
    currency: product.currency,
    status: 'pending',
  });

  return toOrderDto(order);
}

export async function getOrderById(id: string): Promise<PublicOrderDto> {
  const order = await OrderModel.findById(id).exec();

  if (order === null) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Pedido não encontrado.');
  }

  // O endpoint de status do pedido é público e não deve expor dados pessoais do cliente.
  return toPublicOrderDto(order);
}
