'use client'; // ОБЯЗАТЕЛЬНО для Client Components

// Пример Next.js Client Component
// Файл: apps/frontend/src/components/ui/ProductCard/ProductCard.tsx

import { useState } from 'react';

interface ProductCardProps {
  id: string;
  name: string;
  price: number;
  description: string;
  onAddToCart?: (id: string) => void;
}

export function ProductCard({
  id,
  name,
  price,
  description,
  onAddToCart,
}: ProductCardProps) {
  // Client Component может использовать состояние и хуки
  const [isAdding, setIsAdding] = useState(false);

  const handleAddToCart = async () => {
    setIsAdding(true);
    try {
      // Клиентский fetch запрос
      await fetch(`/api/cart`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: id }),
      });

      onAddToCart?.(id);
    } catch (error) {
      console.error('Failed to add to cart:', error);
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className="border rounded-lg p-4 hover:shadow-lg transition-shadow">
      <h3 className="text-xl font-semibold mb-2">{name}</h3>
      <p className="text-gray-600 mb-4">{description}</p>
      <div className="flex items-center justify-between">
        <span className="text-lg font-bold">${price}</span>
        <button
          onClick={handleAddToCart}
          disabled={isAdding}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
        >
          {isAdding ? 'Adding...' : 'Add to Cart'}
        </button>
      </div>
    </div>
  );
}
