import { useCallback, useEffect, useState } from 'react';
import { getProducts } from '../services/productsApi';
import type { Product } from '../types/product';

export interface ProductsResource {
  products: Product[];
  isLoading: boolean;
  error: unknown;
  reload: () => void;
}

export function useProducts(): ProductsResource {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadProducts(): Promise<void> {
      try {
        const data = await getProducts();

        if (!cancelled) {
          setProducts(data);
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

    void loadProducts();

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const reload = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadToken((token) => token + 1);
  }, []);

  return { products, isLoading, error, reload };
}
