import { useOptions } from "@/demo/useOptions";
import { OptionLabel } from "@/components/ProtoLabel";
import { FileText } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { type Sop, type SopVersion } from "@/domain";
import { useT } from "@/i18n";
import { useSopLabels } from "./labels";
import { ProtoLabel } from "@/components/ProtoLabel";

export const KindBadge = ({ kind }: { kind: Sop["kind"] }) => {
  const labels = useSopLabels();
  return <StatusBadge tone={kind === "SDS" ? "info" : "brand"} label={labels.kind(kind)} />;
};

/**
 * What stands in for the document itself (D9): the prototype stores no file,
 * so opening a version shows its details and says so. A Word or PowerPoint
 * file is shown as its PDF copy, which is what the request asks for.
 */
export const DocumentPreview = ({ sop, version, testId }: { sop: Sop; version: SopVersion; testId?: string }) => {
  const { t, lang } = useT();
  const labels = useSopLabels();
  // Showing the file in the page (Word and PowerPoint included) is outside the
  // base quote: without it the document opens as its PDF copy, as today's files do.
  const options = useOptions();
  const stored = version.fileName ?? `${sop.id}-v${version.number}.${version.fileType}`;
  const fileName = options ? stored : stored.replace(/\.[a-z]+$/i, ".pdf");
  return (
    <div className="rounded-lg border border-border bg-background p-3" data-testid={testId} data-version={version.number}>
      <div className="flex flex-wrap items-center gap-2">
        <FileText className="h-4 w-4 shrink-0 text-brand" aria-hidden />
        <p className="min-w-0 flex-1 text-sm font-medium text-foreground">{t("sop.preview.title", { title: sop.title, n: version.number })}</p>
        <ProtoLabel kind={options ? "newService" : "simulated"} />
        {options && <OptionLabel />}
      </div>
      <p className="mt-1 break-all text-xs text-muted-foreground">
        {t("sop.preview.file", { name: fileName })} · {labels.openFile(version.fileType)}
      </p>
      {options && <div className="mt-3 space-y-2 rounded-md border border-dashed border-border bg-card p-3" aria-hidden>
        <div className="h-2.5 w-2/3 rounded bg-muted" />
        <div className="h-2 w-full rounded bg-muted/70" />
        <div className="h-2 w-11/12 rounded bg-muted/70" />
        <div className="h-2 w-4/5 rounded bg-muted/70" />
        <div className="h-2 w-full rounded bg-muted/70" />
        <div className="h-2 w-3/5 rounded bg-muted/70" />
      </div>}
      {options && <p className="mt-2 text-xs text-muted-foreground">{t("sop.preview.note")}</p>}
      <p className="sr-only">{version.changeSummary[lang]}</p>
    </div>
  );
};
