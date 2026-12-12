import { type Sop, type SopVersion } from "@/domain";
import { type StringKey, useT } from "@/i18n";

/** SOP categories are their own option list (src/domain/options.ts); translated here. */
export const useSopLabels = () => {
  const { t } = useT();
  return {
    kind: (kind: Sop["kind"]) => t(`sop.kind.${kind}` as StringKey),
    // A category typed nowhere else (there is no free-text category) always has a string.
    category: (category: string) => (`sop.category.${category}` in CATEGORY_KEYS ? t(`sop.category.${category}` as StringKey) : category),
    file: (fileType: SopVersion["fileType"]) => t(`sop.file.${fileType}` as StringKey),
  };
};

const CATEGORY_KEYS: Record<string, true> = {
  "sop.category.Biosecurity": true,
  "sop.category.Animal Care": true,
  "sop.category.Feed Mill": true,
  "sop.category.Safety": true,
  "sop.category.Chemical Safety": true,
};
