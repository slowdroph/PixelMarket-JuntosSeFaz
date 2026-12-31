import { useCallback, useEffect, useState } from 'react';
import { getProductById } from '../services/productsApi';
import type { Product } from '../types/product';

export interface ProductResource {
  product: Product | null;
  isLoading: boolean;
  error: unknown;
  reload: () => void;
}

export function useProduct(productId: string): ProductResource {
  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadProduct(): Promise<void> {
      try {
        const data = await getProductById(productId);

        if (!cancelled) {
          setProduct(data);
          setError(null);
          setIsLoading(false);
        }
      } catch (loadError: unknown) {
        if (!cancelled) {
          setError(loadError);
          setIsLoading(false);
        }
      }
    }

    void loadProduct();

    return () => {
      cancelled = true;
    };
  }, [productId, reloadToken]);

  const reload = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadToken((token) => token + 1);
  }, []);

  return { product, isLoading, error, reload };
}
