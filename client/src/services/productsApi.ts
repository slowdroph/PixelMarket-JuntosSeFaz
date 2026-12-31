import type { Product } from '../types/product';
import { request } from './apiClient';

export function getProducts(): Promise<Product[]> {
  return request<Product[]>('/api/products');
}

export function getProductById(id: string): Promise<Product> {
  return request<Product>(`/api/products/${encodeURIComponent(id)}`);
}
