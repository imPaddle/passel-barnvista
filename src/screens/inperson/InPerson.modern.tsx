import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { CalendarCheck, CheckCircle2, ClipboardCheck, FileText, HelpCircle, Paperclip, Plus, UserPlus, X } from "lucide-react";
import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { Field } from "@/components/Field";
import { MultiSelectList } from "@/components/MultiSelectList";
import { PageHeader } from "@/components/PageHeader";
import { SearchInput } from "@/components/SearchInput";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  TRAINING_CATEGORIES,
  addAttendees,
  attendanceEffect,
  attendeeChoices,
  directReports,
  fullName,
  getDomain,
  personById,
  publishedTrainings,
  recordSession,
  sessionsFor,
  siteById,
  updateDomain,
  useCurrentPerson,
  useDomain,
  type InPersonSession,
  type Person,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { categoryLabel, formatDate, jobTitleLabel, useT } from "@/i18n";
import { SimulatedBadge } from "@/screens/training/BuilderParts";

const NONE = "none";
const ALL = "all";
/** Sample file names for "Add materials" (labelled Simulated; nothing is uploaded). */
const SAMPLE_MATERIALS = ["session-slides.pptx", "sign-in-sheet.pdf", "handout.docx"];

const dateInput = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * In-person training, Modernized (spec 4.3, request item 14). A manager
 * records a session, checks who attended among their direct and indirect
 * reports, and each attendee gets a completed record. Nobody else signs in and
 * nobody signs. Written for a phone: the manager is usually standing in the
 * room.
 *
 * What is open (the form, or a session) lives in the URL, so the laptop window
 * and the phone frame stay on the same thing.
 */
export const InPersonModern = () => {
  const state = useDomain();
  const viewer = useCurrentPerson();
  const { t, lang } = useT();
  const to = useScreenTo();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const go = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams();
    for (const key of ["new", "session"]) {
      const value = key in patch ? patch[key] : params.get(key);
      if (value) next.set(key, value);
    }
    navigate(to(`/in-person?${next.toString()}`));
  };

  const sessions = useMemo(() => sessionsFor(state, viewer), [state, viewer]);
  const open = sessions.find((s) => s.id === params.get("session"));
  const people = useMemo(() => attendeeChoices(state, viewer), [state, viewer]);

  if (params.get("new") === "1") return <RecordSession people={people} onCancel={() => go({ new: null })} onSaved={(id) => go({ new: null, session: id })} />;
  if (open) return <SessionDetail session={open} people={people} onBack={() => go({ session: null })} />;

  return (
    <div>
      <PageHeader
        title={t("nav.inPerson")}
        subtitle={viewer.role === "admin" ? t("ip.subtitle.admin") : t("ip.subtitle.manager", { n: people.length })}
        actions={
          <Button onClick={() => go({ new: "1" })} data-testid="ip-new" disabled={people.length === 0}>
            <Plus className="mr-1.5 h-4 w-4" aria-hidden />
            {t("ip.new")}
          </Button>
        }
      />
      <p className="mb-4 flex max-w-3xl items-start gap-2 rounded-lg border border-border bg-muted/30 p-3 text-sm text-foreground">
        <ClipboardCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
        <span>{t("ip.how")}</span>
      </p>
      {sessions.length === 0 ? (
        <EmptyState icon={<CalendarCheck className="h-8 w-8" />} title={t("ip.empty.title")} message={t("ip.empty.body")} />
      ) : (
        <ul className="grid gap-2 md:grid-cols-2" data-testid="ip-sessions">
          {sessions.map((s) => {
            const training = s.trainingId ? state.trainings.find((tr) => tr.id === s.trainingId) : undefined;
            const by = personById(state, s.recordedById);
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => go({ session: s.id })}
                  data-testid="ip-session"
                  data-session={s.id}
                  className="w-full rounded-lg border border-border bg-card p-3 text-left shadow-sm transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 active:scale-[0.99] motion-reduce:transition-none"
                >
                  <span className="flex items-start gap-2">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-foreground">{s.title}</span>
                      <span className="block text-xs text-muted-foreground">
                        {formatDate(s.date, lang, true)} · {categoryLabel(s.category, lang)}
                        {by && ` · ${t("pp.sessions.by", { who: fullName(by) })}`}
                      </span>
                    </span>
                    <StatusBadge tone="success" label={s.attendeeIds.length === 1 ? t("ip.attended.one") : t("ip.attended", { n: s.attendeeIds.length })} />
                  </span>
                  <span className="mt-1.5 block text-xs text-muted-foreground">{training ? t("ip.countsAs.line", { title: training.title[lang] }) : t("ip.countsAs.noneLine")}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// The attendee checklist
// ---------------------------------------------------------------------------

const AttendeePicker = ({ people, selected, onChange, directIds }: { people: Person[]; selected: string[]; onChange: (ids: string[]) => void; directIds?: Set<string> }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const [query, setQuery] = useState("");
  const [siteId, setSiteId] = useState(ALL);

  const sites = useMemo(() => {
    const ids = new Set(people.map((p) => p.siteId));
    return state.sites.filter((s) => ids.has(s.id)).sort((a, b) => a.name.localeCompare(b.name));
  }, [state.sites, people]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people
      .filter((p) => siteId === ALL || p.siteId === siteId)
      .filter((p) => !q || `${fullName(p)} ${siteById(state, p.siteId)?.name ?? ""} ${p.jobTitle}`.toLowerCase().includes(q));
  }, [people, siteId, query, state]);
  const shownIds = useMemo(() => new Set(shown.map((p) => p.id)), [shown]);

  return (
    <div data-testid="ip-picker">
      <div className="mb-2 grid gap-2 sm:grid-cols-[1fr_14rem]">
        <SearchInput value={query} onChange={setQuery} placeholder={t("ip.attendees.search")} ariaLabel={t("ip.attendees.search")} />
        <Select value={siteId} onValueChange={setSiteId}>
          <SelectTrigger aria-label={t("db.filter.location")} data-testid="ip-site"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("ip.attendees.allSites")}</SelectItem>
            {sites.map((s) => (
              <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <MultiSelectList
        options={shown.map((p) => ({
          id: p.id,
          label: fullName(p),
          description: `${jobTitleLabel(p.jobTitle, lang)} · ${siteById(state, p.siteId)?.name ?? ""}`,
          trailing: directIds?.has(p.id) ? <StatusBadge tone="muted" label={t("ip.attendees.direct")} /> : undefined,
        }))}
        // The list shows the people who match the search and the site; picks outside it are kept.
        selected={selected.filter((id) => shownIds.has(id))}
        onChange={(picked) => onChange([...selected.filter((id) => !shownIds.has(id)), ...picked])}
        countLabel={(n, total) => t("ip.attendees.count", { n, total })}
        selectAllLabel={t("ip.attendees.checkAll")}
        clearAllLabel={t("ip.attendees.uncheckAll")}
        emptyLabel={t("ip.attendees.empty")}
        maxHeightClass="max-h-80"
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// Record a session
// ---------------------------------------------------------------------------

const RecordSession = ({ people, onCancel, onSaved }: { people: Person[]; onCancel: () => void; onSaved: (id: string) => void }) => {
  const state = useDomain();
  const viewer = useCurrentPerson();
  const { t, lang } = useT();
  const today = dateInput(Date.now());
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(today);
  const [category, setCategory] = useState<string>(TRAINING_CATEGORIES[0]);
  const [trainingId, setTrainingId] = useState(NONE);
  const [materials, setMaterials] = useState<string[]>([]);
  const [attendeeIds, setAttendeeIds] = useState<string[]>([]);
  const [tried, setTried] = useState(false);

  const trainings = useMemo(() => publishedTrainings(state).sort((a, b) => a.title[lang].localeCompare(b.title[lang])), [state, lang]);
  const training = trainings.find((tr) => tr.id === trainingId);
  const direct = useMemo(() => new Set(directReports(state, viewer.id).map((p) => p.id)), [state, viewer.id]);
  const effect = useMemo(() => attendanceEffect(state, training?.id, attendeeIds), [state, training, attendeeIds]);

  const pickTraining = (id: string) => {
    setTrainingId(id);
    const picked = trainings.find((tr) => tr.id === id);
    if (picked) {
      setCategory(picked.category);
      if (!title.trim()) setTitle(picked.title[lang]);
    }
  };

  const problems = { title: !title.trim(), attendees: attendeeIds.length === 0, date: !date || date > today };
  const save = () => {
    setTried(true);
    if (problems.title || problems.attendees || problems.date) return;
    const before = getDomain();
    let id = "";
    updateDomain((s) => {
      const out = recordSession(s, { title, category, date, trainingId: training?.id ?? null, materials, attendeeIds }, viewer);
      id = out.id;
      return out.state;
    });
    toast.success(attendeeIds.length === 1 ? t("ip.saved.toast.one") : t("ip.saved.toast", { n: attendeeIds.length }), {
      description: training ? t("ip.saved.toast.body", { n: effect.completes.length + effect.adds.length, title: training.title[lang] }) : undefined,
      action: {
        label: t("wo.undo"),
        // Takes the session and the records it made back out; nothing else is touched.
        onClick: () =>
          updateDomain((s) => ({
            ...s,
            inPersonSessions: s.inPersonSessions.filter((x) => x.id !== id),
            assignments: s.assignments
              .filter((a) => a.inPersonSessionId !== id || before.assignments.some((b) => b.id === a.id))
              .map((a) => (a.inPersonSessionId === id ? before.assignments.find((b) => b.id === a.id) ?? a : a)),
          })),
      },
    });
    onSaved(id);
  };

  return (
    <div data-testid="ip-form">
      <BackLink onClick={onCancel}>{t("ip.back")}</BackLink>
      <PageHeader title={t("ip.new")} subtitle={t("ip.new.subtitle")} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="space-y-4">
          <Card className="space-y-3 p-4">
            <p className="font-medium text-foreground">{t("ip.section.session")}</p>
            <Field label={t("ip.field.countsAs")} help={t("ip.field.countsAs.help")}>
              <Select value={trainingId} onValueChange={pickTraining}>
                <SelectTrigger data-testid="ip-training"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t("ip.countsAs.none")}</SelectItem>
                  {trainings.map((tr) => (
                    <SelectItem key={tr.id} value={tr.id}>{tr.title[lang]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label={t("ip.field.title")} htmlFor="ip-title" error={tried && problems.title ? t("ip.error.title") : undefined}>
              <Input id="ip-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("ip.field.title.placeholder")} autoComplete="off" data-testid="ip-title" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("ip.field.date")} htmlFor="ip-date" error={tried && problems.date ? t("ip.error.date") : undefined}>
                <Input id="ip-date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} data-testid="ip-date" />
              </Field>
              <Field label={t("db.filter.categories")}>
                <Select value={category} onValueChange={setCategory} disabled={Boolean(training)}>
                  <SelectTrigger data-testid="ip-category"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TRAINING_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>{categoryLabel(c, lang)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-foreground">{t("ip.section.materials")}</p>
              <SimulatedBadge />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{t("ip.materials.help")}</p>
            {materials.length > 0 && (
              <ul className="mt-2 space-y-1" data-testid="ip-materials">
                {materials.map((m) => (
                  <li key={m} className="flex items-center gap-2 rounded-md border border-border bg-background px-2 py-1.5 text-sm">
                    <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{m}</span>
                    <button type="button" onClick={() => setMaterials(materials.filter((x) => x !== m))} aria-label={t("ip.materials.remove", { name: m })} className="rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              disabled={materials.length >= SAMPLE_MATERIALS.length}
              onClick={() => setMaterials([...materials, SAMPLE_MATERIALS.find((m) => !materials.includes(m))!])}
              data-testid="ip-add-material"
            >
              <Paperclip className="mr-1.5 h-4 w-4" aria-hidden />
              {t("ip.materials.add")}
            </Button>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-4">
            <p className="font-medium text-foreground">{t("ip.section.attendees")}</p>
            <p className="mb-3 mt-1 text-xs text-muted-foreground">{viewer.role === "admin" ? t("ip.attendees.help.admin") : t("ip.attendees.help.manager")}</p>
            <AttendeePicker people={people} selected={attendeeIds} onChange={setAttendeeIds} directIds={direct} />
            {tried && problems.attendees && <p role="alert" className="mt-2 text-sm text-destructive">{t("ip.error.attendees")}</p>}
          </Card>

          <Card className="space-y-2 p-4" data-testid="ip-effect" aria-live="polite">
            <p className="font-medium text-foreground">{t("ip.section.effect")}</p>
            {attendeeIds.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("ip.effect.none")}</p>
            ) : training ? (
              <ul className="space-y-1 text-sm text-foreground">
                <li data-testid="ip-effect-completes" data-count={effect.completes.length}>{t("ip.effect.completes", { n: effect.completes.length, title: training.title[lang] })}</li>
                {effect.alreadyCurrent.length > 0 && <li data-testid="ip-effect-current" data-count={effect.alreadyCurrent.length}>{t("ip.effect.current", { n: effect.alreadyCurrent.length })}</li>}
                {effect.adds.length > 0 && <li data-testid="ip-effect-adds" data-count={effect.adds.length}>{t("ip.effect.adds", { n: effect.adds.length })}</li>}
              </ul>
            ) : (
              <p className="text-sm text-foreground">{t("ip.effect.attendanceOnly", { n: attendeeIds.length })}</p>
            )}
            <p className="flex items-start gap-2 text-xs text-muted-foreground">
              <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden />
              <span>{t("ip.effect.note")}</span>
            </p>
          </Card>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={onCancel}>{t("wo.cancel")}</Button>
            <Button onClick={save} data-testid="ip-save">
              <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden />
              {attendeeIds.length === 0 ? t("ip.save") : attendeeIds.length === 1 ? t("ip.save.one") : t("ip.save.many", { n: attendeeIds.length })}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// A recorded session
// ---------------------------------------------------------------------------

const SessionDetail = ({ session, people, onBack }: { session: InPersonSession; people: Person[]; onBack: () => void }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const [adding, setAdding] = useState(false);
  const [more, setMore] = useState<string[]>([]);

  useEffect(() => {
    setAdding(false);
    setMore([]);
  }, [session.id]);

  const training = session.trainingId ? state.trainings.find((tr) => tr.id === session.trainingId) : undefined;
  const by = personById(state, session.recordedById);
  const attendees = session.attendeeIds.map((id) => personById(state, id)).filter((p): p is Person => Boolean(p)).sort((a, b) => a.lastName.localeCompare(b.lastName));
  const missed = people.filter((p) => !session.attendeeIds.includes(p.id));

  const saveMore = () => {
    if (more.length === 0) return;
    updateDomain((s) => addAttendees(s, session.id, more));
    toast.success(more.length === 1 ? t("ip.added.toast.one") : t("ip.added.toast", { n: more.length }));
    setAdding(false);
    setMore([]);
  };

  return (
    <div data-testid="ip-detail" data-session={session.id} data-attendees={session.attendeeIds.length}>
      <BackLink onClick={onBack}>{t("ip.back")}</BackLink>
      <PageHeader
        title={session.title}
        subtitle={`${formatDate(session.date, lang, true)} · ${categoryLabel(session.category, lang)}${by ? ` · ${t("pp.sessions.by", { who: fullName(by) })}` : ""}`}
        actions={
          !adding && missed.length > 0 ? (
            <Button variant="outline" onClick={() => setAdding(true)} data-testid="ip-add-attendees">
              <UserPlus className="mr-1.5 h-4 w-4" aria-hidden />
              {t("ip.addAttendees")}
            </Button>
          ) : undefined
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="space-y-4">
          <Card className="space-y-2 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("ip.field.countsAs")}</p>
            <p className="text-sm text-foreground" data-testid="ip-detail-training">{training ? training.title[lang] : t("ip.countsAs.none")}</p>
            <p className="text-xs text-muted-foreground">{training ? t("ip.detail.countsNote") : t("ip.detail.attendanceNote")}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("ip.section.materials")}</p>
            {session.materials.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">{t("ip.materials.none")}</p>
            ) : (
              <ul className="mt-2 space-y-1">
                {session.materials.map((m) => (
                  <li key={m} className="flex items-center gap-2 text-sm text-foreground">
                    <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 truncate">{m}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          {adding && (
            <Card className="p-4" data-testid="ip-add-panel">
              <p className="mb-3 font-medium text-foreground">{t("ip.addAttendees")}</p>
              <AttendeePicker people={missed} selected={more} onChange={setMore} />
              <div className="mt-3 flex justify-end gap-2">
                <Button variant="outline" onClick={() => { setAdding(false); setMore([]); }}>{t("wo.cancel")}</Button>
                <Button onClick={saveMore} disabled={more.length === 0} data-testid="ip-add-save">{more.length <= 1 ? t("ip.save.one") : t("ip.save.many", { n: more.length })}</Button>
              </div>
            </Card>
          )}
          <Card className="p-4">
            <p className="mb-2 flex flex-wrap items-center gap-2 font-medium text-foreground">
              {t("ip.section.attended")}
              <StatusBadge tone="success" label={attendees.length === 1 ? t("ip.attended.one") : t("ip.attended", { n: attendees.length })} />
            </p>
            <ul className="divide-y divide-border" data-testid="ip-attendees">
              {attendees.map((p) => {
                const record = training ? state.assignments.find((a) => a.personId === p.id && a.trainingId === training.id && !a.superseded) : undefined;
                const viaThis = record?.inPersonSessionId === session.id;
                return (
                  <li key={p.id} className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:gap-3" data-testid="ip-attendee" data-person={p.id} data-record={viaThis ? "session" : record?.progress === "completed" ? "current" : "none"}>
                    <span className="flex min-w-0 flex-1 items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                      <span className="min-w-0">
                        <span className="block text-sm text-foreground">{fullName(p)}</span>
                        <span className="block text-xs text-muted-foreground">{jobTitleLabel(p.jobTitle, lang)} · {siteById(state, p.siteId)?.name}</span>
                      </span>
                    </span>
                    {training && record?.progress === "completed" && (
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {viaThis ? t("ip.record.session") : t("ip.record.already")}
                        {record.certifiedUntil && ` · ${t("home.certifiedUntil", { date: formatDate(record.certifiedUntil, lang, true) })}`}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
};
