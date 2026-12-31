import {
  Banknote,
  Briefcase,
  Bus,
  Coffee,
  CreditCard,
  Home,
  Landmark,
  Laptop,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Tag,
  Utensils,
} from 'lucide-react-native';
import React from 'react';

import { colors } from '@/theme';
import type { CategoryId, WalletType } from '@/types/finance';

export function CategoryIcon({
  categoryId,
  size = 18,
  color = colors.text,
}: {
  categoryId: CategoryId;
  size?: number;
  color?: string;
}) {
  const props = { size, color, strokeWidth: 2 };
  switch (categoryId) {
    case 'coffee':
      return <Coffee {...props} />;
    case 'lunch':
      return <Utensils {...props} />;
    case 'bus':
      return <Bus {...props} />;
    case 'groceries':
      return <ShoppingCart {...props} />;
    case 'rent':
      return <Home {...props} />;
    case 'fun':
      return <Sparkles {...props} />;
    case 'bills':
      return <Receipt {...props} />;
    case 'shopping':
      return <ShoppingBag {...props} />;
    case 'salary':
      return <Briefcase {...props} />;
    case 'freelance':
      return <Laptop {...props} />;
    case 'other':
    default:
      return <Tag {...props} />;
  }
}

export function WalletIcon({
  type,
  size = 16,
  color = colors.text,
}: {
  type: WalletType;
  size?: number;
  color?: string;
}) {
  const props = { size, color, strokeWidth: 2 };
  switch (type) {
    case 'cash':
      return <Banknote {...props} />;
    case 'bank':
      return <Landmark {...props} />;
    case 'ewallet':
      return <Smartphone {...props} />;
    case 'card':
      return <CreditCard {...props} />;
  }
}
