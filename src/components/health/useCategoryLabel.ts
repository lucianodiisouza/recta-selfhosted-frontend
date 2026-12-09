import { useCallback } from 'react';
import { useI18n } from '../../context/I18nContext';
import { getCategoryDisplayName, type CustomCategoryInfo } from '../../lib/enums';
import type { CustomCategoryRef } from '../../hooks/api/useInsights';

/** Label of an enum category (translated) or a `CUSTOM:<id>` one (from the response's list). */
export function useCategoryLabel(customCategories: CustomCategoryRef[] | undefined) {
  const { t } = useI18n();
  return useCallback(
    (categoryName: string | null | undefined) => {
      if (!categoryName) return '';
      const custom: CustomCategoryInfo[] = (customCategories ?? []).map((c) => ({ id: c.id, name: c.name, type: c.type as any, color: c.color ?? undefined }));
      return getCategoryDisplayName(categoryName, t as unknown as Record<string, string>, custom);
    },
    [customCategories, t]
  );
}
