import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { CheckCircle2, FileCheck2, FileUp, HelpCircle, Lock, PenLine, SearchX } from "lucide-react";
import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { Field } from "@/components/Field";
import { FilterMenu } from "@/components/FilterMenu";
import { MeterBar } from "@/components/MeterBar";
import { PageHeader } from "@/components/PageHeader";
import { RowChevron, clickableRowInteraction } from "@/components/RowLink";
import { SearchInput } from "@/components/SearchInput";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  DEPARTMENTS,
  SOP_CATEGORIES,
  SOP_FILE_TYPES,
  SOP_KINDS,
  canPublishSops,
  canSeeSignOffs,
  currentVersion,
  fullName,
  getDomain,
  publishSop,
  sopById,
  sopFileName,
  sopPeopleAffected,
  sopProgress,
  sopPublishers,
  sopStanding,
  sopsToSign,
  undoPublishSop,
  updateDomain,
  useCurrentPerson,
  useDomain,
  type GroupRule,
  type Sop,
  type SopFileType,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { departmentLabel, formatDate, useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { SimulatedBadge } from "@/screens/training/BuilderParts";
import { KindBadge } from "./SopParts";
import { useSopLabels } from "./labels";

const ALL = "all";
const NEW = "new";
type KindFilter = "all" | Sop["kind"];

/**
 * SOPs and SDS, Modernized (spec 4.5, request items 15 and 16): the library
 * with each document's current version and file type, what is waiting for the
 * viewer's sign-off, and (for a designated SOP publisher) publishing an update.
 * A document's own page (`SopPage.tsx`, `/sops/:id`) holds the sign-off page,
 * the version history and who signed which version.
 *
 * `?action=publish` opens the publish form, so the navigation's "Publish an
 * SOP" entry and Home's card land on it, and the laptop window and the phone
 * frame stay on the same thing.
 */
export const SopsModern = () => {
  const [params] = useSearchParams();
  return params.get("action") === "publish" ? <PublishUpdate /> : <Library />;
};

// ---------------------------------------------------------------------------
// The library
// ---------------------------------------------------------------------------

const Library = () => {
  const state = useDomain();
  const viewer = useCurrentPerson();
  const { t, lang } = useT();
  const to = useScreenTo();
  const navigate = useNavigate();
  const labels = useSopLabels();
  const [kind, setKind] = useState<KindFilter>("all");
  const [category, setCategory] = useState(ALL);
  const [query, setQuery] = useState("");

  const waiting = useMemo(() => sopsToSign(state, viewer), [state, viewer]);
  const seesSignOffs = canSeeSignOffs(viewer);
  const categories = useMemo(() => SOP_CATEGORIES.filter((c) => state.sops.some((s) => s.category === c)), [state.sops]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const waitingIds = new Set(waiting.map((s) => s.id));
    return state.sops
      .filter((s) => kind === "all" || s.kind === kind)
      .filter((s) => category === ALL || s.category === category)
      .filter((s) => !q || `${s.title} ${s.category} ${labels.category(s.category)} ${s.kind}`.toLowerCase().includes(q))
      .sort((a, b) => Number(waitingIds.has(b.id)) - Number(waitingIds.has(a.id)) || a.title.localeCompare(b.title));
    // `labels` changes only with the language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.sops, waiting, kind, category, query, lang]);

  const filtered = kind !== "all" || category !== ALL || query.trim() !== "";

  return (
    <div data-testid="sop-library">
      <PageHeader
        title={t("sop.title")}
        subtitle={t("sop.subtitle")}
        actions={
          canPublishSops(viewer) ? (
            <Button onClick={() => navigate(to("/sops?action=publish"))} data-testid="sop-publish-open">
              <FileUp className="mr-1.5 h-4 w-4" aria-hidden />
              {t("sop.publish")}
            </Button>
          ) : undefined
        }
      />

      {/* Waiting for the viewer's own sign-off */}
      {waiting.length > 0 ? (
        <Card className="mb-4 border-gold/40 bg-gold-light p-4" data-testid="sop-waiting" data-count={waiting.length}>
          <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
            <PenLine className="h-4 w-4 text-gold" aria-hidden />
            {t("sop.waiting.title")}
            <StatusBadge tone="warning" label={waiting.length} />
          </p>
          <ul className="mt-2 space-y-2">
            {waiting.map((sop) => {
              const version = currentVersion(sop);
              return (
                <li key={sop.id} className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-foreground">{sop.title}</span>
                    <span className="block text-sm text-muted-foreground">{t("sop.waiting.body", { n: version.number, date: formatDate(version.publishedAt, lang) })}</span>
                  </span>
                  <Button className="shrink-0" onClick={() => navigate(to(`/sops/${sop.id}`))} data-testid="sop-waiting-open" data-sop={sop.id}>
                    {t("sop.waiting.action")}
                  </Button>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : (
        <p className="mb-4 flex items-center gap-2 rounded-lg border border-border bg-muted/30 p-3 text-sm text-foreground" data-testid="sop-waiting-none">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden />
          {t("sop.waiting.none")}
        </p>
      )}

      {/* Filters */}
      <div className="mb-3 grid gap-2 md:grid-cols-[auto_14rem_minmax(0,1fr)] md:items-center">
        <SegmentedSwitch<KindFilter>
          ariaLabel={t("sop.kind.label")}
          size="sm"
          value={kind}
          onChange={setKind}
          options={[
            { value: "all", label: t("sop.kind.all") },
            { value: "SOP", label: labels.kind("SOP") },
            { value: "SDS", label: labels.kind("SDS") },
          ]}
        />
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger aria-label={t("sop.pub.field.category")} data-testid="sop-category"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("sop.pub.field.category")}: {t("sop.kind.all")}</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c} value={c}>{labels.category(c)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <SearchInput value={query} onChange={setQuery} placeholder={t("sop.search")} ariaLabel={t("sop.search")} />
      </div>
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="tabular-nums" aria-live="polite" data-testid="sop-count" data-count={rows.length}>{rows.length === 1 ? t("sop.count.one") : t("sop.count", { n: rows.length })}</span>
        {seesSignOffs && <span>{viewer.role === "manager" && !viewer.sopPublisher ? t("sop.scope.manager") : t("sop.scope.all")}</span>}
        {filtered && (
          <button type="button" onClick={() => { setKind("all"); setCategory(ALL); setQuery(""); }} className="text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
            {t("sop.clear")}
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<SearchX className="h-8 w-8" />} title={t("sop.empty.title")} message={t("sop.empty.body")} />
      ) : (
        <ul className="space-y-2" data-testid="sop-list">
          {rows.map((sop) => {
            const version = currentVersion(sop);
            const standing = sopStanding(state, sop, viewer);
            const progress = seesSignOffs ? sopProgress(state, sop, viewer) : null;
            return (
              <li key={sop.id}>
                <Link
                  to={to(`/sops/${sop.id}`)}
                  data-testid="sop-row"
                  data-sop={sop.id}
                  data-kind={sop.kind}
                  data-version={version.number}
                  data-standing={standing}
                  className={cn("group flex flex-col gap-2 rounded-lg border border-border bg-card p-3 shadow-sm md:flex-row md:items-center md:gap-4", clickableRowInteraction)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-foreground">{sop.title}</span>
                      <KindBadge kind={sop.kind} />
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {labels.category(sop.category)} · {t("sop.version", { n: version.number })} · {labels.file(version.fileType)} · {t("sop.updated", { date: formatDate(version.publishedAt, lang, true) })}
                    </span>
                  </span>
                  {progress && (
                    <span className="w-full md:w-44" data-testid="sop-progress" data-asked={progress.asked} data-signed={progress.signed}>
                      {progress.asked > 0 && (
                        <>
                          <span className="block text-xs tabular-nums text-foreground">{t("sop.progress", progress)}</span>
                          <MeterBar
                            className="mt-1"
                            value={Math.round((progress.signed / progress.asked) * 100)}
                            tone={progress.signed === progress.asked ? "success" : "brand"}
                            label={t("sop.progress.label", { n: version.number, ...progress })}
                          />
                        </>
                      )}
                    </span>
                  )}
                  <span className="flex items-center justify-between gap-2 md:w-52 md:justify-end">
                    {standing === "toSign" ? (
                      <StatusBadge tone="warning" label={t("sop.standing.toSign")} />
                    ) : standing === "signed" ? (
                      <StatusBadge tone="success" label={t("sop.standing.signed", { n: version.number })} />
                    ) : sop.audience.length === 0 ? (
                      <StatusBadge tone="muted" label={t("sop.standing.reference")} />
                    ) : (
                      <span />
                    )}
                    <RowChevron />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Publish an update (designated SOP publishers only)
// ---------------------------------------------------------------------------

const valuesOf = (rules: GroupRule[], field: GroupRule["field"]): string[] => rules.filter((r) => r.field === field).flatMap((r) => r.values);

const PublishUpdate = () => {
  const state = useDomain();
  const viewer = useCurrentPerson();
  const { t, lang } = useT();
  const to = useScreenTo();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const labels = useSopLabels();

  const sorted = useMemo(() => [...state.sops].sort((a, b) => a.title.localeCompare(b.title)), [state.sops]);
  const [docId, setDocId] = useState<string>(() => (sopById(getDomain(), params.get("doc")) ? params.get("doc")! : sorted[0]?.id ?? NEW));
  const sop = docId === NEW ? undefined : sopById(state, docId);

  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<Sop["kind"]>("SOP");
  const [category, setCategory] = useState<string>(SOP_CATEGORIES[0]);
  const [fileType, setFileType] = useState<SopFileType>("docx");
  const [summary, setSummary] = useState("");
  const [departments, setDepartments] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [tried, setTried] = useState(false);

  // Choosing a document starts from its own file type and who signs it today.
  useEffect(() => {
    const picked = sopById(getDomain(), docId);
    setFileType(picked ? currentVersion(picked).fileType : "docx");
    setDepartments(picked ? valuesOf(picked.audience, "department") : []);
    setLocations(picked ? valuesOf(picked.audience, "location") : []);
    setTried(false);
  }, [docId]);

  if (!canPublishSops(viewer)) {
    return (
      <div data-testid="sop-publish-denied">
        <BackLink to={to("/sops")}>{t("sop.back")}</BackLink>
        <PageHeader title={t("sop.pub.title")} />
        <Card className="flex max-w-2xl items-start gap-3 p-4">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
          <div>
            <p className="font-medium text-foreground">{t("sop.pub.denied.title")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t("sop.pub.denied.body", { names: sopPublishers(state).map(fullName).join(", ") })}</p>
            <Button variant="outline" className="mt-3" onClick={() => navigate(to("/sops"))}>{t("sop.pub.denied.back")}</Button>
          </div>
        </Card>
      </div>
    );
  }

  // Rules by manager or job title are not edited here; an existing one is kept as it is.
  const otherRules = sop ? sop.audience.filter((r) => r.field !== "department" && r.field !== "location") : [];
  const audience: GroupRule[] = [
    ...(departments.length ? [{ field: "department" as const, values: departments }] : []),
    ...(locations.length ? [{ field: "location" as const, values: locations }] : []),
    ...otherRules,
  ];
  const affected = sopPeopleAffected(state, audience);
  const spanish = affected.filter((p) => p.language === "es").length;
  const nextNumber = sop ? currentVersion(sop).number + 1 : 1;
  const shownTitle = sop?.title ?? title.trim();
  const duplicate = !sop && state.sops.some((s) => s.title.trim().toLowerCase() === title.trim().toLowerCase());
  const problems = { title: !sop && !title.trim(), duplicate: duplicate && Boolean(title.trim()), summary: !summary.trim() };

  const filterLabels = {
    search: t("db.filter.search"),
    selected: (n: number, total: number) => t("db.filter.selected", { n, total }),
    selectAll: t("db.filter.selectAll"),
    clearAll: t("db.filter.clearAll"),
    empty: t("db.filter.empty"),
  };
  const people = (n: number) => (n === 1 ? t("sop.audience.count.one") : t("sop.audience.count", { n }));
  const headCount = (field: "department" | "siteId", value: string) => state.people.filter((p) => p.status === "active" && p[field] === value).length;

  const submit = () => {
    setTried(true);
    if (problems.title || problems.duplicate || problems.summary) return;
    const audienceBefore = sop ? sop.audience : null;
    let out: ReturnType<typeof publishSop> = null;
    updateDomain((s) => {
      out = publishSop(s, { sopId: sop?.id ?? null, title, kind, category, fileType, changeSummary: summary, audience }, viewer);
      return out?.state ?? s;
    });
    const done = out as ReturnType<typeof publishSop>;
    if (!done) return;
    toast.success(t("sop.pub.toast", { n: done.version }), {
      description:
        done.asked === 0 ? t("sop.pub.toast.nobody", { title: shownTitle })
        : done.asked === 1 ? t("sop.pub.toast.asked.one", { title: shownTitle })
        : t("sop.pub.toast.asked", { title: shownTitle, n: done.asked }),
      action: {
        label: t("wo.undo"),
        onClick: () => {
          updateDomain((s) => undoPublishSop(s, done.sopId, done.version, audienceBefore));
          if (done.version === 1) navigate(to("/sops"));
        },
      },
    });
    navigate(to(`/sops/${done.sopId}`));
  };

  return (
    <div data-testid="sop-publish-form">
      <BackLink to={to(sop && params.get("doc") ? `/sops/${sop.id}` : "/sops")}>{t("sop.back")}</BackLink>
      <PageHeader title={t("sop.pub.title")} subtitle={t("sop.pub.subtitle")} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card className="space-y-3 p-4">
            <p className="font-medium text-foreground">{t("sop.pub.section.document")}</p>
            <Field label={t("sop.pub.field.document")} help={sop ? t("sop.pub.document.current", { n: currentVersion(sop).number, date: formatDate(currentVersion(sop).publishedAt, lang, true) }) : undefined}>
              <Select value={docId} onValueChange={setDocId}>
                <SelectTrigger data-testid="sop-pub-document"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {sorted.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.title}</SelectItem>
                  ))}
                  <SelectItem value={NEW}>{t("sop.pub.document.new")}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            {!sop && (
              <>
                <Field
                  label={t("sop.pub.field.title")}
                  htmlFor="sop-pub-title"
                  error={tried && problems.title ? t("sop.pub.error.title") : tried && problems.duplicate ? t("sop.pub.error.duplicate") : undefined}
                >
                  <Input id="sop-pub-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("sop.pub.field.title.placeholder")} autoComplete="off" data-testid="sop-pub-title" />
                </Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t("sop.pub.field.kind")}>
                    <SegmentedSwitch<Sop["kind"]> ariaLabel={t("sop.pub.field.kind")} size="sm" value={kind} onChange={setKind} options={SOP_KINDS.map((k) => ({ value: k, label: labels.kind(k) }))} />
                  </Field>
                  <Field label={t("sop.pub.field.category")}>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger data-testid="sop-pub-category"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {SOP_CATEGORIES.map((c) => (
                          <SelectItem key={c} value={c}>{labels.category(c)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
              </>
            )}
          </Card>

          <Card className="space-y-2 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-foreground">{t("sop.pub.section.file")}</p>
              <SimulatedBadge />
            </div>
            <p className="text-xs text-muted-foreground">{t("sop.pub.file.help")}</p>
            <SegmentedSwitch<SopFileType>
              ariaLabel={t("sop.pub.file.type")}
              size="sm"
              value={fileType}
              onChange={setFileType}
              options={SOP_FILE_TYPES.map((f) => ({ value: f, label: labels.file(f) }))}
            />
            {shownTitle && <p className="break-all text-xs text-muted-foreground" data-testid="sop-pub-filename">{t("sop.pub.file.name", { name: sopFileName(shownTitle, nextNumber, fileType) })}</p>}
          </Card>

          <Card className="space-y-2 p-4">
            <p className="font-medium text-foreground">{t("sop.pub.section.changed")}</p>
            <Field label={t("sop.pub.changed.label")} htmlFor="sop-pub-summary" help={t("sop.pub.changed.help")} error={tried && problems.summary ? t("sop.pub.error.summary") : undefined}>
              <Textarea id="sop-pub-summary" rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder={t("sop.pub.changed.placeholder")} data-testid="sop-pub-summary" />
            </Field>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="space-y-3 p-4">
            <p className="font-medium text-foreground">{t("sop.pub.section.audience")}</p>
            <p className="text-xs text-muted-foreground">{t("sop.pub.audience.help")}</p>
            <div className="flex flex-wrap gap-2">
              <FilterMenu
                testId="sop-pub-departments"
                label={t("db.filter.department")}
                options={DEPARTMENTS.map((d) => ({ id: d, label: departmentLabel(d, lang), description: people(headCount("department", d)) }))}
                selected={departments}
                onChange={setDepartments}
                labels={filterLabels}
              />
              <FilterMenu
                testId="sop-pub-locations"
                label={t("db.filter.location")}
                options={[...state.sites].sort((a, b) => a.name.localeCompare(b.name)).map((s) => ({ id: s.id, label: s.name, description: people(headCount("siteId", s.id)) }))}
                selected={locations}
                onChange={setLocations}
                labels={filterLabels}
              />
            </div>
            <AudienceSummary departments={departments} locations={locations} />
            {otherRules.length > 0 && <p className="text-xs text-muted-foreground">{t("sop.pub.audience.other")}</p>}
          </Card>

          <Card className="space-y-2 p-4" data-testid="sop-pub-effect" data-asked={affected.length} data-version={nextNumber} aria-live="polite">
            <p className="font-medium text-foreground">{t("sop.pub.section.effect")}</p>
            <ul className="space-y-1 text-sm text-foreground">
              <li>
                {sop ? t("sop.pub.effect.version", { n: nextNumber, prev: nextNumber - 1, title: sop.title })
                  : shownTitle ? t("sop.pub.effect.new", { title: shownTitle })
                  : t("sop.pub.effect.untitled")}
              </li>
              <li className="font-medium">
                {affected.length === 0 ? t("sop.pub.effect.nobody") : affected.length === 1 ? t("sop.pub.effect.asked.one") : t("sop.pub.effect.asked", { n: affected.length, es: spanish })}
              </li>
              {sop && <li>{t("sop.pub.effect.kept")}</li>}
              {affected.length > 0 && (
                <li className="flex flex-wrap items-center gap-2">
                  <span>{t("sop.pub.effect.notice")}</span>
                  <SimulatedBadge />
                </li>
              )}
            </ul>
            <p className="flex items-start gap-2 text-xs text-muted-foreground">
              <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden />
              <span>{t("sop.pub.effect.question")}</span>
            </p>
          </Card>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => navigate(to(sop && params.get("doc") ? `/sops/${sop.id}` : "/sops"))}>{t("wo.cancel")}</Button>
            <Button onClick={submit} data-testid="sop-pub-submit">
              <FileCheck2 className="mr-1.5 h-4 w-4" aria-hidden />
              {t("sop.pub.submit", { n: nextNumber })}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

/** The chosen departments and locations, written out (the pills only show a count). */
const AudienceSummary = ({ departments, locations }: { departments: string[]; locations: string[] }) => {
  const state = useDomain();
  const { t, lang } = useT();
  if (departments.length === 0 && locations.length === 0) return <p className="text-sm text-muted-foreground" data-testid="sop-pub-audience">{t("sop.audience.none")}</p>;
  const siteName = (id: string) => state.sites.find((s) => s.id === id)?.name ?? id;
  return (
    <dl className="space-y-1 text-sm" data-testid="sop-pub-audience">
      {departments.length > 0 && (
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted-foreground">{t("db.filter.department")}:</dt>
          <dd className="text-foreground">{departments.map((d) => departmentLabel(d, lang)).join(", ")}</dd>
        </div>
      )}
      {locations.length > 0 && (
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted-foreground">{t("db.filter.location")}:</dt>
          <dd className="text-foreground">{locations.map(siteName).sort().join(", ")}</dd>
        </div>
      )}
    </dl>
  );
};
