import Feather from '@expo/vector-icons/Feather';
import type { ComponentProps } from 'react';

type IncomeCategoryDisplay = {
  color: string | null;
  icon: string | null;
  slug: string | null;
};

const featherGlyphMap = require('@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Feather.json') as Record<
  string,
  number
>;

export const defaultIncomeCategoryIcon: ComponentProps<typeof Feather>['name'] = 'dollar-sign';

export const incomeCategoryIconOptions: {
  label: string;
  name: ComponentProps<typeof Feather>['name'];
}[] = Object.keys(featherGlyphMap)
  .sort((left, right) => left.localeCompare(right))
  .map((name) => ({
    label: name,
    name: name as ComponentProps<typeof Feather>['name'],
  }));

export const incomeCategoryColorOptions = [
  '#2563EB',
  '#16A34A',
  '#D97706',
  '#7C3AED',
  '#EC4899',
  '#0891B2',
  '#DC2626',
  '#475569',
];

export function resolveIncomeCategoryIcon(source: IncomeCategoryDisplay | null | undefined) {
  const rawIcon = source?.icon?.trim().toLowerCase();
  const slug = source?.slug?.trim().toLowerCase();

  const fallbackIconMap: Record<string, ComponentProps<typeof Feather>['name']> = {
    bonuses: 'heart',
    freelance: 'coffee',
    gifts: 'gift',
    'other-income': 'trello',
    refunds: 'repeat',
    salary: 'dollar-sign',
  };

  if (rawIcon) {
    return rawIcon as ComponentProps<typeof Feather>['name'];
  }

  if (slug && fallbackIconMap[slug]) {
    return fallbackIconMap[slug];
  }

  return 'circle';
}

export function getIncomeCategoryColor(source: IncomeCategoryDisplay | null | undefined) {
  return source?.color?.trim() || '#2563eb';
}

export function getIncomeCategoryBackgroundColor(source: IncomeCategoryDisplay | null | undefined) {
  const color = getIncomeCategoryColor(source);

  if (/^#[0-9a-f]{6}$/i.test(color)) {
    return `${color}1F`;
  }

  return 'rgba(37, 99, 235, 0.12)';
}
