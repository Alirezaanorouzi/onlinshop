"use client";

import { useEffect, useState } from "react";
import { apiPath } from "@/lib/api-path";
import type { Product } from "@/lib/types";

export function useProductSearch(query: string, collection?: string) {
  const [results, setResults] = useState<Product[]>([]);

  useEffect(() => {
    const needle = query.trim();
    if (!needle) {
      setResults([]);
      return;
    }

    const params = new URLSearchParams({ query: needle });
    if (collection) params.set("collection", collection);

    const timer = window.setTimeout(() => {
      fetch(apiPath(`/api/products?${params}`))
        .then((response) => response.json())
        .then((data: { products?: Product[] }) => {
          setResults((data.products ?? []).slice(0, 8));
        })
        .catch(() => setResults([]));
    }, 200);

    return () => window.clearTimeout(timer);
  }, [query, collection]);

  return results;
}