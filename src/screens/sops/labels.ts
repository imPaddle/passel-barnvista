import { useOptions } from "@/demo/useOptions";
import { type Sop, type SopVersion } from "@/domain";
import { type StringKey, useT } from "@/i18n";

/** SOP categories are their own option list (src/domain/options.ts); translated here. */
export const useSopLabels = () => {
  const { t } = useT();
  const options = useOptions();
  return {
    kind: (kind: Sop["kind"]) => t(`sop.kind.${kind}` as StringKey),
    // A category typed nowhere else (there is no free-text category) always has a string.
    category: (category: string) => (`sop.category.${category}` in CATEGORY_KEYS ? t(`sop.category.${category}` as StringKey) : category),
    file: (fileType: SopVersion["fileType"]) => t(`sop.file.${fileType}` as StringKey),
    // Showing a Word or PowerPoint file in the page is outside the base quote:
    // without it a document opens as its PDF copy.
    openFile: (fileType: SopVersion["fileType"]) => t(`sop.file.${options ? fileType : "pdf"}` as StringKey),
  };
};

const CATEGORY_KEYS: Record<string, true> = {
  "sop.category.Biosecurity": true,
  "sop.category.Animal Care": true,
  "sop.category.Feed Mill": true,
  "sop.category.Safety": true,
  "sop.category.Chemical Safety": true,
};
