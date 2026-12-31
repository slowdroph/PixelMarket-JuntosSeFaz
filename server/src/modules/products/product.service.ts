import { AppError } from '../../common/errors.js';
import { ProductModel, type ProductDocument } from './product.model.js';

export interface ProductDto {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  currency: string;
  imageUrl: string;
  category: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export function toProductDto(product: ProductDocument): ProductDto {
  return {
    id: product._id.toString(),
    name: product.name,
    slug: product.slug,
    description: product.description,
    price: product.price,
    currency: product.currency,
    imageUrl: product.imageUrl,
    category: product.category,
    isActive: product.isActive,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

export async function listActiveProducts(): Promise<ProductDto[]> {
  const products = await ProductModel.find({ isActive: true })
    .sort({ createdAt: -1, _id: -1 })
    .exec();

  return products.map(toProductDto);
}

export async function getActiveProductById(id: string): Promise<ProductDto> {
  const product = await ProductModel.findOne({ _id: id, isActive: true }).exec();

  if (product === null) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Produto não encontrado.');
  }

  return toProductDto(product);
}
