import { OptionOnly } from "@/demo/OptionOnly";
import { OptionLabel } from "@/components/ProtoLabel";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { BookOpen, CheckCircle2, Download, FileSearch, FileText, FileUp, History, PenLine } from "lucide-react";
import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { FigureTile } from "@/components/FigureTile";
import { FilterPill } from "@/components/FilterPill";
import { PageHeader } from "@/components/PageHeader";
import { SearchInput } from "@/components/SearchInput";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  canPublishSops,
  canSeeSignOffs,
  currentVersion,
  fullName,
  mySignOffs,
  personById,
  signSop,
  signedCount,
  siteById,
  sopAudience,
  sopById,
  sopStanding,
  updateDomain,
  useCurrentPerson,
  useDomain,
  versionSignOffs,
  withdrawSignOff,
  type Person,
  type Sop,
  type SopVersion,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { departmentLabel, formatDate, groupValueLabel, jobTitleLabel, useT, type StringKey } from "@/i18n";
import { downloadCsv } from "@/lib/exportTable";
import { DocumentPreview, KindBadge } from "./SopParts";
import { useSopLabels } from "./labels";

type Show = "asked" | "signed" | "outstanding";
const PAGE = 25;

/**
 * One document, Modernized (spec 4.5): the sign-off page for the viewer (what
 * changed, open the document, confirm, sign), their own sign-offs version by
 * version, the version history, and, for managers, admins and SOP publishers,
 * who signed which version.
 */
export const SopPageModern = () => {
  const state = useDomain();
  const viewer = useCurrentPerson();
  const { t } = useT();
  const to = useScreenTo();
  const navigate = useNavigate();
  const { id } = useParams();
  const labels = useSopLabels();
  const sop = sopById(state, id);

  if (!sop) {
    return (
      <div data-testid="sop-missing">
        <BackLink to={to("/sops")}>{t("sop.back")}</BackLink>
        <EmptyState icon={<FileSearch className="h-8 w-8" />} title={t("sop.notFound.title")} message={t("sop.notFound.body")} />
      </div>
    );
  }

  const version = currentVersion(sop);
  const seesSignOffs = canSeeSignOffs(viewer);

  return (
    <div data-testid="sop-page" data-sop={sop.id} data-version={version.number} data-standing={sopStanding(state, sop, viewer)}>
      <BackLink to={to("/sops")}>{t("sop.back")}</BackLink>
      <PageHeader
        title={sop.title}
        subtitle={t("sop.meta", { kind: labels.kind(sop.kind), category: labels.category(sop.category), n: version.number, file: labels.file(version.fileType) })}
        actions={
          canPublishSops(viewer) ? (
            <Button variant="outline" onClick={() => navigate(to(`/sops?action=publish&doc=${sop.id}`))} data-testid="sop-publish-this">
              <FileUp className="mr-1.5 h-4 w-4" aria-hidden />
              {t("sop.publish")}
            </Button>
          ) : undefined
        }
      />
      <div className={seesSignOffs ? "grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]" : "max-w-2xl space-y-4"}>
        <div className="space-y-4">
          <SignOffCard sop={sop} viewer={viewer} />
          <OptionOnly bare><MySignOffs sop={sop} viewer={viewer} /></OptionOnly>
          <VersionHistory sop={sop} />
        </div>
        {seesSignOffs && <WhoSigned sop={sop} viewer={viewer} />}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// The sign-off page
// ---------------------------------------------------------------------------

const SignOffCard = ({ sop, viewer }: { sop: Sop; viewer: Person }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const labels = useSopLabels();
  const version = currentVersion(sop);
  const standing = sopStanding(state, sop, viewer);
  const [opened, setOpened] = useState(false);
  const [showing, setShowing] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  // A new version (published in another tab, or by switching persona) starts the page over.
  useEffect(() => {
    setOpened(false);
    setShowing(false);
    setConfirmed(false);
  }, [sop.id, version.number, viewer.id]);

  if (standing === "reference") {
    return (
      <Card className="flex items-start gap-3 p-4" data-testid="sop-reference-card">
        <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-medium text-foreground">{t("sop.reference.title")}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{sop.audience.length === 0 ? t("sop.reference.nobody") : t("sop.reference.notYou")}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => setShowing((v) => !v)} aria-expanded={showing} data-testid="sop-open-doc">
            <FileText className="mr-1.5 h-4 w-4" aria-hidden />
            {showing ? t("sop.preview.close") : t("sop.sign.open", { n: version.number, file: labels.openFile(version.fileType) })}
          </Button>
          {showing && <div className="mt-3"><DocumentPreview sop={sop} version={version} testId="sop-preview" /></div>}
        </div>
      </Card>
    );
  }

  const publisher = personById(state, version.publisherId);
  const changed = (
    <div className="rounded-lg border border-border bg-muted/30 p-3">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{version.number === 1 ? t("sop.sign.first") : t("sop.sign.changed", { n: version.number })}</p>
      <p className="mt-1 text-sm text-foreground" data-testid="sop-changed">{version.changeSummary[lang]}</p>
    </div>
  );

  if (standing === "signed") {
    const mine = state.signOffs.find((s) => s.sopId === sop.id && s.personId === viewer.id && s.version === version.number);
    return (
      <Card className="space-y-3 border-success/40 p-4" data-testid="sop-signed-card" data-version={version.number}>
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden />
          <div>
            <p className="font-medium text-foreground">{t("sop.signed.title", { n: version.number })}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{t("sop.signed.body", { date: formatDate(mine?.signedAt ?? version.publishedAt, lang, true) })}</p>
          </div>
        </div>
        {changed}
        <Button variant="outline" size="sm" onClick={() => setShowing((v) => !v)} aria-expanded={showing} data-testid="sop-open-doc">
          <FileText className="mr-1.5 h-4 w-4" aria-hidden />
          {showing ? t("sop.preview.close") : t("sop.sign.open", { n: version.number, file: labels.openFile(version.fileType) })}
        </Button>
        {showing && <DocumentPreview sop={sop} version={version} testId="sop-preview" />}
      </Card>
    );
  }

  const sign = () => {
    if (!opened || !confirmed) return;
    updateDomain((s) => signSop(s, sop.id, viewer.id));
    // If the sign-off is undone, the page starts over: open, confirm, sign.
    setOpened(false);
    setShowing(false);
    setConfirmed(false);
    toast.success(t("sop.sign.toast", { n: version.number }), {
      description: t("sop.sign.toast.body", { title: sop.title }),
      action: { label: t("wo.undo"), onClick: () => updateDomain((s) => withdrawSignOff(s, sop.id, viewer.id, version.number)) },
    });
  };

  return (
    <Card className="space-y-3 border-gold/50 p-4" data-testid="sop-sign-card" data-version={version.number}>
      <div className="flex items-start gap-3">
        <PenLine className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden />
        <div>
          <p className="font-medium text-foreground">{t("sop.sign.title", { n: version.number })}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{t("sop.sign.published", { date: formatDate(version.publishedAt, lang, true), who: publisher ? fullName(publisher) : "" })}</p>
        </div>
      </div>
      {changed}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={opened ? "outline" : "default"}
          onClick={() => {
            setOpened(true);
            setShowing((v) => !v || !opened);
          }}
          aria-expanded={showing}
          data-testid="sop-open-doc"
        >
          <FileText className="mr-1.5 h-4 w-4" aria-hidden />
          {showing ? t("sop.preview.close") : t("sop.sign.open", { n: version.number, file: labels.openFile(version.fileType) })}
        </Button>
        {opened && <StatusBadge tone="success" label={t("sop.sign.opened")} />}
      </div>
      {showing && <DocumentPreview sop={sop} version={version} testId="sop-preview" />}
      <label className={`flex items-start gap-2 rounded-lg border border-border p-3 text-sm ${opened ? "cursor-pointer text-foreground" : "text-muted-foreground"}`}>
        <Checkbox checked={confirmed} disabled={!opened} onCheckedChange={(v) => setConfirmed(v === true)} className="mt-0.5" data-testid="sop-confirm" />
        <span>{t("sop.sign.confirm", { n: version.number })}</span>
      </label>
      {!opened && <p className="text-xs text-muted-foreground" data-testid="sop-open-first">{t("sop.sign.openFirst")}</p>}
      <Button className="w-full sm:w-auto" disabled={!opened || !confirmed} onClick={sign} data-testid="sop-sign-button">
        <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden />
        {t("sop.sign.button", { n: version.number })}
      </Button>
    </Card>
  );
};

/** The viewer's own sign-offs, version by version: an earlier one stays when a new version is published. */
const MySignOffs = ({ sop, viewer }: { sop: Sop; viewer: Person }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const rows = mySignOffs(state, sop, viewer.id);
  const standing = sopStanding(state, sop, viewer);
  if (standing === "reference" && !rows.some((r) => r.signOff)) return null;
  const current = currentVersion(sop).number;
  return (
    <Card className="p-4" data-testid="sop-mine">
      <p className="mb-2 flex items-center gap-2 font-medium text-foreground">{t("sop.mine.title")}<OptionLabel className="ml-auto" /></p>
      <ul className="divide-y divide-border">
        {rows.map(({ version, signOff }) => (
          <li key={version.number} className="flex items-center justify-between gap-3 py-2 text-sm" data-testid="sop-mine-row" data-version={version.number} data-signed={signOff ? "yes" : "no"}>
            <span className="text-foreground">{t("sop.version", { n: version.number })}</span>
            {signOff ? (
              <StatusBadge tone="success" label={t("sop.mine.signed", { date: formatDate(signOff.signedAt, lang, true) })} />
            ) : version.number === current && standing === "toSign" ? (
              <StatusBadge tone="warning" label={t("sop.mine.needed")} />
            ) : (
              <span className="text-xs text-muted-foreground">{t("sop.mine.notSigned")}</span>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
};

// ---------------------------------------------------------------------------
// Version history
// ---------------------------------------------------------------------------

const VersionHistory = ({ sop }: { sop: Sop }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const labels = useSopLabels();
  const [open, setOpen] = useState<number | null>(null);
  const current = currentVersion(sop).number;
  const audience = sopAudience(state, sop);

  return (
    <Card className="p-4" data-testid="sop-history" data-versions={sop.versions.length}>
      <p className="mb-1 flex items-center gap-2 font-medium text-foreground">
        <History className="h-4 w-4 text-brand" aria-hidden />
        {t("sop.history.title")}
      </p>
      <ol className="divide-y divide-border">
        {[...sop.versions].reverse().map((version: SopVersion) => {
          const publisher = personById(state, version.publisherId);
          const signed = signedCount(state, sop.id, version.number);
          return (
            <li key={version.number} className="py-3" data-testid="sop-history-row" data-version={version.number} data-file={version.fileType} data-signed={signed}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-foreground">{t("sop.version", { n: version.number })}</span>
                {version.number === current && <StatusBadge tone="brand" label={t("sop.history.current")} />}
                <span className="ml-auto text-xs tabular-nums text-muted-foreground">{signed === 1 ? t("sop.history.signed.one") : t("sop.history.signed", { n: signed })}</span>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("sop.history.by", { date: formatDate(version.publishedAt, lang, true), who: publisher ? fullName(publisher) : "", file: labels.file(version.fileType) })}
              </p>
              <p className="mt-1 text-sm text-foreground">{version.changeSummary[lang]}</p>
              <button
                type="button"
                onClick={() => setOpen(open === version.number ? null : version.number)}
                aria-expanded={open === version.number}
                className="mt-1 text-xs text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                data-testid="sop-history-open"
              >
                {open === version.number ? t("sop.preview.close") : `${t("sop.history.view")}: ${t("sop.version", { n: version.number })}`}
              </button>
              {open === version.number && <div className="mt-2"><DocumentPreview sop={sop} version={version} /></div>}
            </li>
          );
        })}
      </ol>
      <div className="mt-2 border-t border-border pt-3" data-testid="sop-audience" data-count={audience.length}>
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("sop.audience.title")}</p>
        {sop.audience.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">{t("sop.audience.none")}</p>
        ) : (
          <p className="mt-1 text-sm text-foreground">
            {sop.audience
              .map((rule) => `${t(`db.filter.${rule.field}` as StringKey)}: ${rule.values.map((v) => (rule.field === "department" ? departmentLabel(v, lang) : groupValueLabel(state, rule.field, v, lang))).join(", ")}`)
              .join(" · ")}
            {" · "}
            <span className="tabular-nums text-muted-foreground">{audience.length === 1 ? t("sop.audience.count.one") : t("sop.audience.count", { n: audience.length })}</span>
          </p>
        )}
      </div>
    </Card>
  );
};

// ---------------------------------------------------------------------------
// Who signed which version
// ---------------------------------------------------------------------------

const WhoSigned = ({ sop, viewer }: { sop: Sop; viewer: Person }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const to = useScreenTo();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const current = currentVersion(sop).number;
  const asked = Number(params.get("v"));
  const versionNumber = sop.versions.some((v) => v.number === asked) ? asked : current;
  const [show, setShow] = useState<Show>("asked");
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);

  useEffect(() => {
    setShow("asked");
    setQuery("");
    setAll(false);
  }, [sop.id, versionNumber]);

  const data = useMemo(() => versionSignOffs(state, sop, versionNumber, viewer), [state, sop, versionNumber, viewer]);
  const rows = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.rows
      .filter((r) => show === "asked" || (show === "signed" ? Boolean(r.signOff) : !r.signOff))
      .filter((r) => !q || `${fullName(r.person)} ${siteById(state, r.person.siteId)?.name ?? ""}`.toLowerCase().includes(q))
      // Outstanding first: those are the people to chase.
      .sort((a, b) => Number(Boolean(a.signOff)) - Number(Boolean(b.signOff)));
  }, [data, show, query, state]);
  if (!data) return null;

  const replacedOn = sop.versions.find((v) => v.number === versionNumber + 1)?.publishedAt;
  const shown = all ? rows : rows.slice(0, PAGE);

  const exportCsv = () => {
    downloadCsv(
      `sign-offs-${sop.id}-v${versionNumber}.csv`,
      [t("sop.report.col.person"), t("sop.report.col.jobTitle"), t("sop.report.col.site"), t("sop.report.col.version"), t("sop.report.col.status"), t("sop.report.col.signedAt")],
      rows.map((r) => [
        fullName(r.person),
        jobTitleLabel(r.person.jobTitle, lang),
        siteById(state, r.person.siteId)?.name ?? "",
        versionNumber,
        r.signOff ? t("sop.report.csv.signed") : t("sop.report.csv.outstanding"),
        r.signOff ? formatDate(r.signOff.signedAt, lang, true) : "",
      ]),
    );
    toast.success(t("sop.report.exported", { n: rows.length, v: versionNumber }));
  };

  return (
    <Card className="self-start p-4" data-testid="sop-report" data-version={versionNumber} data-asked={data.rows.length} data-signed={data.signed} data-outstanding={data.outstanding}>
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto font-medium text-foreground">{t("sop.report.title")}</p>
        <Button variant="outline" size="sm" onClick={exportCsv} disabled={rows.length === 0} data-testid="sop-export">
          <Download className="mr-1.5 h-4 w-4" aria-hidden />
          {t("sop.report.export")}
        </Button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{viewer.role === "manager" && !viewer.sopPublisher ? t("sop.scope.manager") : t("sop.scope.all")}</p>

      <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label={t("sop.report.version")}>
        {[...sop.versions].reverse().map((v) => (
          <FilterPill key={v.number} active={v.number === versionNumber} onClick={() => navigate(to(`/sops/${sop.id}?v=${v.number}`))}>
            <span data-testid="sop-report-version" data-version={v.number}>
              {v.number === current ? t("sop.report.versionCurrent", { n: v.number, date: formatDate(v.publishedAt, lang) }) : t("sop.report.versionOption", { n: v.number, date: formatDate(v.publishedAt, lang) })}
            </span>
          </FilterPill>
        ))}
      </div>

      {data.isCurrent ? (
        <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label={t("sop.report.show")}>
          <FigureTile label={t("sop.report.asked")} value={data.rows.length} pressed={show === "asked"} onPress={() => setShow("asked")} />
          <FigureTile label={t("sop.report.signed")} value={data.signed} tone="success" pressed={show === "signed"} onPress={() => setShow("signed")} delay={60} />
          <FigureTile label={t("sop.report.outstanding")} value={data.outstanding} tone={data.outstanding ? "destructive" : "neutral"} pressed={show === "outstanding"} onPress={() => setShow("outstanding")} delay={120} />
        </div>
      ) : (
        <p className="mt-3 rounded-lg border border-border bg-muted/30 p-3 text-sm text-foreground" data-testid="sop-report-earlier">
          {t("sop.report.earlier", { n: versionNumber, date: replacedOn ? formatDate(replacedOn, lang, true) : "" })}
        </p>
      )}

      <div className="mt-3">
        <SearchInput value={query} onChange={setQuery} placeholder={t("sop.report.search")} ariaLabel={t("sop.report.search")} />
      </div>

      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground" data-testid="sop-report-empty">
          {!data.isCurrent ? t("sop.report.empty.earlier") : show === "outstanding" && data.rows.length > 0 && !query.trim() ? t("sop.report.allSigned", { n: versionNumber }) : t("sop.report.empty")}
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-border" data-testid="sop-report-rows">
          {shown.map(({ person, signOff }) => (
            <li key={person.id} className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:gap-3" data-testid="sop-report-row" data-person={person.id} data-signed={signOff ? "yes" : "no"}>
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-foreground">{fullName(person)}</span>
                <span className="block text-xs text-muted-foreground">{jobTitleLabel(person.jobTitle, lang)} · {siteById(state, person.siteId)?.name}</span>
              </span>
              {signOff ? (
                <StatusBadge tone="success" className="self-start sm:self-center" label={t("sop.report.status.signed", { date: formatDate(signOff.signedAt, lang, true) })} />
              ) : (
                <StatusBadge tone="destructive" className="self-start sm:self-center" label={t("sop.report.status.outstanding")} />
              )}
            </li>
          ))}
        </ul>
      )}
      {!all && rows.length > PAGE && (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setAll(true)} data-testid="sop-report-all">
          {t("sop.report.showAll", { n: rows.length })}
        </Button>
      )}
    </Card>
  );
};
