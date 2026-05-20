import Feather from '@expo/vector-icons/Feather';
import type { ComponentProps } from 'react';

type ExpenseDisplay = {
  color: string | null;
  icon: string | null;
  slug?: string | null;
};

const featherGlyphMap = require('@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Feather.json') as Record<
  string,
  number
>;

export const defaultExpenseCategoryIcon: ComponentProps<typeof Feather>['name'] = 'shopping-bag';
export const defaultObligationTypeIcon: ComponentProps<typeof Feather>['name'] = 'credit-card';

export const expenseIconOptions: {
  label: string;
  name: ComponentProps<typeof Feather>['name'];
}[] = Object.keys(featherGlyphMap)
  .sort((left, right) => left.localeCompare(right))
  .map((name) => ({
    label: name,
    name: name as ComponentProps<typeof Feather>['name'],
  }));

export const expenseColorOptions = [
  '#2563EB',
  '#16A34A',
  '#D97706',
  '#7C3AED',
  '#EC4899',
  '#0891B2',
  '#DC2626',
  '#475569',
];

export function resolveExpenseCategoryIcon(source: ExpenseDisplay | null | undefined) {
  const rawIcon = source?.icon?.trim().toLowerCase();
  const slug = source?.slug?.trim().toLowerCase();

  const fallbackIconMap: Record<string, ComponentProps<typeof Feather>['name']> = {
    food: 'coffee',
    groceries: 'shopping-cart',
    health: 'heart',
    house: 'home',
    shopping: 'shopping-bag',
    transport: 'truck',
  };

  if (rawIcon) {
    return rawIcon as ComponentProps<typeof Feather>['name'];
  }

  if (slug && fallbackIconMap[slug]) {
    return fallbackIconMap[slug];
  }

  return defaultExpenseCategoryIcon;
}

export function resolveObligationTypeIcon(source: ExpenseDisplay | null | undefined) {
  const rawIcon = source?.icon?.trim().toLowerCase();

  if (rawIcon) {
    return rawIcon as ComponentProps<typeof Feather>['name'];
  }

  return defaultObligationTypeIcon;
}

export function getExpenseEntityColor(source: ExpenseDisplay | null | undefined) {
  return source?.color?.trim() || '#2563eb';
}

export function getExpenseEntityBackgroundColor(source: ExpenseDisplay | null | undefined) {
  const color = getExpenseEntityColor(source);

  if (/^#[0-9a-f]{6}$/i.test(color)) {
    return `${color}1F`;
  }

  return 'rgba(37, 99, 235, 0.12)';
}
