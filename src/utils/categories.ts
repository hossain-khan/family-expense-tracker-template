import {
  DEFAULT_CATEGORIES,
  CATEGORY_COLOR_PALETTE,
  RECURRING_DEFAULT_CATEGORIES,
  QUICK_PICK_CATEGORIES,
} from '../config/categories';

export { DEFAULT_CATEGORIES, CATEGORY_COLOR_PALETTE, RECURRING_DEFAULT_CATEGORIES, QUICK_PICK_CATEGORIES };

export function getCategoryColor(categoryName: string): string {
  if (DEFAULT_CATEGORIES[categoryName]) {
    return DEFAULT_CATEGORIES[categoryName].color;
  }
  let hash = 0;
  for (let i = 0; i < categoryName.length; i++) {
    hash = categoryName.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % CATEGORY_COLOR_PALETTE.length;
  return CATEGORY_COLOR_PALETTE[index];
}
