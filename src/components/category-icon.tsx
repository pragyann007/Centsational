import {
  ArrowLeftRight,
  Banknote,
  Briefcase,
  Bus,
  Coffee,
  CreditCard,
  Home,
  Landmark,
  Laptop,
  Receipt,
  Scale,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Tag,
  Utensils,
} from 'lucide-react-native';
import React from 'react';
import { Text } from 'react-native';

import { colors } from '@/theme';
import type { CategoryId, CategoryMeta, WalletType } from '@/types/finance';

export function CategoryIcon({
  categoryId,
  category,
  size = 18,
  color = colors.text,
  isTransfer = false,
}: {
  categoryId: CategoryId;
  category?: CategoryMeta;
  size?: number;
  color?: string;
  isTransfer?: boolean;
}) {
  if (isTransfer) {
    return <ArrowLeftRight size={size} color={color} strokeWidth={2} />;
  }

  if (category?.emoji) {
    return <Text style={{ fontSize: size, lineHeight: size + 4 }}>{category.emoji}</Text>;
  }

  const iconKey = category?.iconName ?? categoryId;
  const props = { size, color, strokeWidth: 2 };
  switch (iconKey) {
    case 'coffee':
      return <Coffee {...props} />;
    case 'lunch':
    case 'utensils':
      return <Utensils {...props} />;
    case 'bus':
      return <Bus {...props} />;
    case 'groceries':
    case 'shopping-cart':
      return <ShoppingCart {...props} />;
    case 'rent':
    case 'home':
      return <Home {...props} />;
    case 'fun':
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'bills':
    case 'receipt':
      return <Receipt {...props} />;
    case 'shopping':
    case 'shopping-bag':
      return <ShoppingBag {...props} />;
    case 'salary':
    case 'briefcase':
      return <Briefcase {...props} />;
    case 'freelance':
    case 'laptop':
      return <Laptop {...props} />;
    case 'other':
    case 'tag':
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
    case 'loan':
      return <Scale {...props} />;
  }
}
