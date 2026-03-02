// Пример Next.js Server Component
// Файл: apps/frontend/src/app/products/page.tsx

import { Metadata } from 'next';

// Server Component (по умолчанию в Next.js App Router)
// НЕ НУЖНО указывать 'use client'

interface Product {
  id: string;
  name: string;
  price: number;
  description: string;
}

// Metadata экспортируется отдельно
export const metadata: Metadata = {
  title: 'Products | Claude Proj',
  description: 'Browse our product catalog',
};

// Async функция для получения данных напрямую в Server Component
async function getProducts(): Promise<Product[]> {
  const response = await fetch('http://localhost:4000/api/v1/products', {
    cache: 'no-store', // или 'force-cache' для кеширования
  });

  if (!response.ok) {
    throw new Error('Failed to fetch products');
  }

  return response.json();
}

// Server Component может быть async
export default async function ProductsPage() {
  // Данные загружаются на сервере
  const products = await getProducts();

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-6">Products</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {products.map((product) => (
          <div key={product.id} className="border rounded-lg p-4">
            <h2 className="text-xl font-semibold mb-2">{product.name}</h2>
            <p className="text-gray-600 mb-4">{product.description}</p>
            <p className="text-lg font-bold">${product.price}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
