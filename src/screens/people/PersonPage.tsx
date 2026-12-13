import { useOptions } from "@/demo/useOptions";
import { OptionLabel } from "@/components/ProtoLabel";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowRightLeft, CalendarDays, History, UserCheck, UserX } from "lucide-react";
import { BackLink } from "@/components/BackLink";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Field, ReadOnlyField } from "@/components/Field";
import { PageHeader } from "@/components/PageHeader";
import { SectionHeader } from "@/components/SectionHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DEPARTMENTS,
  JOB_TITLE_ES,
  TRANSFER_DUE_DAYS,
  addPerson,
  assignmentStatus,
  fullName,
  groupFieldsOf,
  inOnboarding,
  keptRecords,
  managerChoices,
  openAssignments,
  personById,
  personEvents,
  personTraining,
  rehirePerson,
  sameGroups,
  siteById,
  terminatePerson,
  trainingsForPerson,
  transferPerson,
  transferPreview,
  updateDomain,
  useCurrentPerson,
  useDomain,
  type Assignment,
  type GroupFields,
  type Lang,
  type Person,
  type Training,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { categoryLabel, departmentLabel, formatDate, jobTitleLabel, useDueLabel, useT, type StringKey } from "@/i18n";
import type { StatusTone } from "@/lib/status";

const DAY = 86_400_000;
const NONE = "none";
const JOB_TITLES = Object.keys(JOB_TITLE_ES).sort();

const STATUS_TONE: Record<string, StatusTone> = { completed: "success", pastDue: "destructive", inProgress: "info", notStarted: "muted" };
const EVENT_TONE: Record<string, StatusTone> = { added: "success", changed: "info", terminated: "destructive", rehired: "brand", transferred: "warning" };

export const PersonBadges = ({ person }: { person: Person }) => {
  const { t } = useT();
  return (
    <span className="flex flex-wrap items-center gap-1">
      <StatusBadge tone={person.status === "active" ? "success" : "muted"} label={t(person.status === "active" ? "pp.status.active" : "pp.status.terminated")} />
      {person.source === "manual" && <StatusBadge tone="info" label={t("pp.source.manual")} />}
      {person.rehiredDate && person.status === "active" && <StatusBadge tone="brand" label={t("sc.onb.rehired")} />}
    </span>
  );
};

/** The four grouping fields as form controls (Add a person, Transfer). */
const GroupFieldInputs = ({ value, onChange, excludeId }: { value: GroupFields; onChange: (next: GroupFields) => void; excludeId?: string }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const managers = useMemo(() => managerChoices(state).filter((p) => p.id !== excludeId), [state, excludeId]);
  const sites = useMemo(() => [...state.sites].sort((a, b) => a.name.localeCompare(b.name)), [state.sites]);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={t("db.filter.department")}>
        <Select value={value.department} onValueChange={(v) => onChange({ ...value, department: v })}>
          <SelectTrigger data-testid="gf-department"><SelectValue /></SelectTrigger>
          <SelectContent>
            {DEPARTMENTS.map((d) => (
              <SelectItem key={d} value={d}>{departmentLabel(d, lang)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label={t("db.filter.location")}>
        <Select value={value.siteId} onValueChange={(v) => onChange({ ...value, siteId: v })}>
          <SelectTrigger data-testid="gf-location"><SelectValue /></SelectTrigger>
          <SelectContent>
            {sites.map((s) => (
              <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label={t("db.filter.manager")}>
        <Select value={value.managerId ?? NONE} onValueChange={(v) => onChange({ ...value, managerId: v === NONE ? null : v })}>
          <SelectTrigger data-testid="gf-manager"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>{t("pp.noManager")}</SelectItem>
            {managers.map((p) => (
              <SelectItem key={p.id} value={p.id}>{fullName(p)} · {siteById(state, p.siteId)?.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label={t("db.filter.jobTitle")}>
        <Select value={value.jobTitle} onValueChange={(v) => onChange({ ...value, jobTitle: v })}>
          <SelectTrigger data-testid="gf-jobTitle"><SelectValue /></SelectTrigger>
          <SelectContent>
            {JOB_TITLES.map((j) => (
              <SelectItem key={j} value={j}>{jobTitleLabel(j, lang)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    </div>
  );
};

const TitleList = ({ label, trainings, lang, tone, testId }: { label: string; trainings: Training[]; lang: Lang; tone: StatusTone; testId: string }) =>
  trainings.length === 0 ? null : (
    <div data-testid={testId} data-count={trainings.length}>
      <p className="text-sm text-foreground">{label}</p>
      <ul className="mt-1 flex flex-wrap gap-1.5">
        {trainings.map((tr) => (
          <li key={tr.id}><StatusBadge tone={tone} label={tr.title[lang]} /></li>
        ))}
      </ul>
    </div>
  );

// ---------------------------------------------------------------------------
// A person
// ---------------------------------------------------------------------------

/**
 * One person: the four grouping fields, what they are assigned and why, the
 * records kept as history, and what happened to the record over time. Transfer,
 * deactivate and rehire are here for a person added by hand and for
 * corrections; for someone in the Paylocity file the same changes normally
 * arrive with the weekly import (plan Question 40).
 */
export const PersonPage = ({ person, onBack, onOpen }: { person: Person; onBack: () => void; onOpen: (id: string) => void }) => {
  const state = useDomain();
  const viewer = useCurrentPerson();
  const { t, lang } = useT();
  const to = useScreenTo();
  const dueLabel = useDueLabel();
  const [dialog, setDialog] = useState<"transfer" | "terminate" | "rehire" | null>(null);

  const training = useMemo(() => personTraining(state, person.id), [state, person.id]);
  const events = useMemo(() => personEvents(state, person.id), [state, person.id]);
  const manager = personById(state, person.managerId);
  const site = siteById(state, person.siteId);
  const active = person.status === "active";
  const open = openAssignments(state, person.id).length;
  const kept = keptRecords(state, person.id);
  const restart = trainingsForPerson(state, person).length;
  const onboarding = inOnboarding(state, person);

  const terminate = () => {
    updateDomain((s) => terminatePerson(s, person.id, viewer));
    toast.success(t("pp.terminate.toast", { name: fullName(person) }));
  };
  const rehire = () => {
    updateDomain((s) => rehirePerson(s, person.id, viewer));
    toast.success(t("pp.rehire.toast", { name: fullName(person), n: restart }));
  };

  const closedLabel = (a: Assignment) =>
    t(a.closedReason === "terminated" ? "pp.closed.terminated" : a.closedReason === "transferred" ? "pp.closed.transferred" : a.closedReason === "rehired" ? "pp.closed.rehired" : "pp.closed.earlier");

  // The request: no roster changes typed into BarnVista for people in the Paylocity
  // file. Transfer, Deactivate and Rehire are offered only for people added by hand.
  // That restriction, the change history and the calendar link are outside the
  // base quote: with the scope setting off the three actions are offered for everyone.
  const options = useOptions();
  const byHand = !options || person.source === "manual";

  return (
    <div data-testid="pp-person" data-person={person.id} data-status={person.status} data-source={person.source}>
      <BackLink onClick={onBack}>{t("pp.back")}</BackLink>
      <PageHeader
        title={fullName(person)}
        subtitle={`${jobTitleLabel(person.jobTitle, lang)} · ${site?.name ?? ""}`}
        actions={
          byHand && <div className="flex flex-wrap gap-2">
            {active ? (
              <>
                <Button variant="outline" onClick={() => setDialog("transfer")} data-testid="pp-transfer">
                  <ArrowRightLeft className="mr-1.5 h-4 w-4" aria-hidden />
                  {t("pp.transfer")}
                </Button>
                <Button variant="outline" onClick={() => setDialog("terminate")} data-testid="pp-terminate" disabled={person.id === viewer.id}>
                  <UserX className="mr-1.5 h-4 w-4" aria-hidden />
                  {t("pp.terminate")}
                </Button>
              </>
            ) : (
              <Button onClick={() => setDialog("rehire")} data-testid="pp-rehire">
                <UserCheck className="mr-1.5 h-4 w-4" aria-hidden />
                {t("pp.rehire")}
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="space-y-4">
          <Card className="p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <PersonBadges person={person} />
              <StatusBadge tone="muted" label={t(person.source === "paylocity" ? "pp.source.paylocity" : "pp.source.manualLong")} />
              {onboarding && <StatusBadge tone="info" label={t("sc.kind.onboarding")} />}
            </div>
            {!active && person.terminatedDate && <p className="mb-3 text-sm text-muted-foreground" data-testid="pp-terminated-note">{t("pp.terminated.since", { date: formatDate(person.terminatedDate, lang, true) })}</p>}
            <SectionHeader>{t("pp.section.groups")}</SectionHeader>
            <div className="grid gap-3 sm:grid-cols-2" data-testid="pp-groups-fields">
              <ReadOnlyField label={t("db.filter.department")} value={departmentLabel(person.department, lang)} />
              <ReadOnlyField label={t("db.filter.location")} value={site?.name ?? ""} />
              <ReadOnlyField
                label={t("db.filter.manager")}
                value={
                  manager ? (
                    <button type="button" onClick={() => onOpen(manager.id)} className="text-left text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">{fullName(manager)}</button>
                  ) : (
                    <span className="text-warning">{t("pp.noManager")}</span>
                  )
                }
              />
              <ReadOnlyField label={t("db.filter.jobTitle")} value={jobTitleLabel(person.jobTitle, lang)} />
            </div>
            <SectionHeader className="mt-4">{t("pp.section.record")}</SectionHeader>
            <div className="grid gap-3 md:grid-cols-2">
              <ReadOnlyField label={t("pp.field.email")} value={<span className="break-all">{person.email}</span>} wide />
              <ReadOnlyField label={t("pp.col.language")} value={t(person.language === "es" ? "lang.es" : "lang.en")} />
              <ReadOnlyField label={t("pp.field.start")} value={formatDate(person.startDate, lang, true)} />
              <ReadOnlyField label={t("pp.field.hire")} value={formatDate(person.hireDate, lang, true)} />
            </div>
            {(options || person.source !== "paylocity") && (
              <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {t(person.source === "paylocity" ? "pp.note.paylocity" : "pp.note.manual")}
                {person.source === "paylocity" && <OptionLabel />}
              </p>
            )}
          </Card>

          {options && <Card className="p-4" data-testid="pp-history" data-option>
            <p className="mb-2 flex items-center gap-2 font-medium text-foreground">
              <History className="h-4 w-4 text-brand" aria-hidden />
              {t("pp.section.history")}
              <OptionLabel className="ml-auto" />
            </p>
            {events.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("pp.history.none", { date: formatDate(person.hireDate, lang, true) })}</p>
            ) : (
              <ol className="space-y-3">
                {events.map((e) => {
                  const by = personById(state, e.byId);
                  return (
                    <li key={e.id} className="text-sm" data-testid="pp-event" data-type={e.type}>
                      <p className="flex flex-wrap items-center gap-2">
                        <StatusBadge tone={EVENT_TONE[e.type]} label={t(`import.${e.type}` as StringKey)} />
                        <span className="tabular-nums text-muted-foreground">{formatDate(e.at, lang, true)}</span>
                        <span className="text-xs text-muted-foreground">· {e.source === "paylocity" ? t("pp.event.paylocity") : by ? t("pp.event.manualBy", { who: fullName(by) }) : t("pp.event.manual")}</span>
                      </p>
                      <p className="mt-1 text-foreground">{e.detail[lang]}</p>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>}
        </div>

        <div className="space-y-4">
          <Card className="p-4" data-testid="pp-current" data-count={training.current.length}>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <p className="font-medium text-foreground">{t("pp.section.training")}</p>
              <span className="text-xs tabular-nums text-muted-foreground">{t("pp.training.count", { n: training.current.length, open })}</span>
              {active && options && (
                <Link to={to(`/schedule?person=${person.id}`)} className="ml-auto inline-flex items-center gap-1 text-xs text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                  {t("pp.training.calendar")} · {t("proto.option")}
                </Link>
              )}
            </div>
            {training.current.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t(active ? "pp.training.none" : "pp.training.noneOpen")}</p>
            ) : (
              <ul className="divide-y divide-border">
                {training.current.map(({ assignment: a, training: tr }) => {
                  const status = assignmentStatus(a);
                  return (
                    <li key={a.id} className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:gap-3" data-testid="pp-assignment" data-training={tr.id} data-status={status} data-reason={a.reason}>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm text-foreground">{tr.title[lang]}</span>
                        <span className="block text-xs text-muted-foreground">
                          {categoryLabel(tr.category, lang)} · {t(`pp.reason.${a.reason}` as StringKey)}
                          {a.completedVia === "inPerson" && ` · ${t("pp.viaInPerson")}`}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {status === "completed" ? (a.certifiedUntil ? t("home.certifiedUntil", { date: formatDate(a.certifiedUntil, lang, true) }) : "") : dueLabel(a.dueDate)}
                        </span>
                        <StatusBadge tone={STATUS_TONE[status]} label={t(`status.${status}` as StringKey)} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {training.history.length > 0 && (
            <Card className="p-4" data-testid="pp-kept" data-count={training.history.length}>
              <p className="font-medium text-foreground">{t("pp.section.kept")}</p>
              <ul className="divide-y divide-border">
                {training.history.map(({ assignment: a, training: tr }) => (
                  <li key={a.id} className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:gap-3" data-testid="pp-kept-row" data-closed={a.closedReason ?? ""}>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-foreground">{tr.title[lang]}</span>
                      <span className="block text-xs text-muted-foreground">
                        {a.progress === "completed" && a.completedAt ? t("pp.kept.completed", { date: formatDate(a.completedAt, lang, true) }) : t("pp.kept.notCompleted")}
                        {a.attempts.length > 0 && ` · ${t("pp.kept.score", { score: a.attempts[a.attempts.length - 1].score })}`}
                      </span>
                    </span>
                    <StatusBadge tone="muted" label={closedLabel(a)} className="self-start sm:self-auto" />
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {training.sessions.length > 0 && (
            <Card className="p-4" data-testid="pp-sessions">
              <p className="mb-2 font-medium text-foreground">{t("pp.section.sessions")}</p>
              <ul className="divide-y divide-border">
                {training.sessions.map((s) => {
                  const by = personById(state, s.recordedById);
                  return (
                    <li key={s.id} className="py-2 text-sm">
                      <span className="block text-foreground">{s.title}</span>
                      <span className="block text-xs text-muted-foreground">
                        {formatDate(s.date, lang, true)} · {categoryLabel(s.category, lang)}
                        {by && ` · ${t("pp.sessions.by", { who: fullName(by) })}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </div>
      </div>

      <TransferDialog person={person} open={dialog === "transfer"} onClose={() => setDialog(null)} />
      <ConfirmDialog
        open={dialog === "terminate"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={t("pp.terminate.title", { name: fullName(person) })}
        description={t("pp.terminate.body")}
        confirmLabel={t("pp.terminate")}
        cancelLabel={t("wo.cancel")}
        destructive
        onConfirm={terminate}
      >
        <ul className="list-disc space-y-1 pl-5 text-sm text-foreground" data-testid="pp-terminate-summary">
          <li>{t("pp.terminate.kept", { n: kept })}</li>
          <li>{t("pp.terminate.closed", { n: open })}</li>
        </ul>
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === "rehire"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={t("pp.rehire.title", { name: fullName(person) })}
        description={t("pp.rehire.body")}
        confirmLabel={t("pp.rehire")}
        cancelLabel={t("wo.cancel")}
        onConfirm={rehire}
      >
        <ul className="list-disc space-y-1 pl-5 text-sm text-foreground" data-testid="pp-rehire-summary">
          <li>{t("pp.rehire.assigned", { n: restart, days: state.settings.onboardingDays, date: formatDate(Date.now() + state.settings.onboardingDays * DAY, lang, true) })}</li>
          <li>{t("pp.rehire.kept", { n: state.assignments.filter((a) => a.personId === person.id).length })}</li>
        </ul>
      </ConfirmDialog>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Transfer
// ---------------------------------------------------------------------------

const TransferDialog = ({ person, open, onClose }: { person: Person; open: boolean; onClose: () => void }) => {
  const state = useDomain();
  const viewer = useCurrentPerson();
  const { t, lang } = useT();
  const [next, setNext] = useState<GroupFields>(groupFieldsOf(person));

  useEffect(() => {
    if (open) setNext(groupFieldsOf(person));
    // Reset the form each time the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, person.id]);

  const unchanged = sameGroups(groupFieldsOf(person), next);
  const preview = useMemo(() => transferPreview(state, person, next), [state, person, next]);
  const due = formatDate(Date.now() + TRANSFER_DUE_DAYS * DAY, lang, true);

  const confirm = () => {
    updateDomain((s) => transferPerson(s, person.id, next, viewer));
    toast.success(t("pp.transfer.toast", { name: fullName(person), n: preview.picksUp.length }));
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto" data-testid="pp-transfer-dialog">
        <DialogHeader>
          <DialogTitle>{t("pp.transfer.title", { name: fullName(person) })}</DialogTitle>
          <DialogDescription>{t("pp.transfer.body")}</DialogDescription>
        </DialogHeader>
        <GroupFieldInputs value={next} onChange={setNext} excludeId={person.id} />
        <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3" data-testid="pp-transfer-preview" aria-live="polite">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("pp.transfer.preview")}</p>
          {unchanged ? (
            <p className="text-sm text-muted-foreground">{t("pp.transfer.unchanged")}</p>
          ) : (
            <>
              <TitleList testId="pp-tp-picks" tone="brand" lang={lang} trainings={preview.picksUp} label={t("pp.transfer.picksUp", { n: preview.picksUp.length, date: due })} />
              <TitleList testId="pp-tp-carries" tone="success" lang={lang} trainings={preview.carriesOver} label={t("pp.transfer.carries", { n: preview.carriesOver.length })} />
              <TitleList testId="pp-tp-closes" tone="warning" lang={lang} trainings={preview.closes} label={t("pp.transfer.closes", { n: preview.closes.length })} />
              <TitleList testId="pp-tp-keeps" tone="muted" lang={lang} trainings={preview.keeps} label={t("pp.transfer.keeps", { n: preview.keeps.length })} />
              {preview.picksUp.length + preview.closes.length === 0 && <p className="text-sm text-muted-foreground">{t("pp.transfer.sameTraining")}</p>}
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("wo.cancel")}</Button>
          <Button onClick={confirm} disabled={unchanged} data-testid="pp-transfer-confirm">{t("pp.transfer.confirm")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// ---------------------------------------------------------------------------
// Add a person
// ---------------------------------------------------------------------------

/** Add a person by hand: for someone who is not in the Paylocity file. */
export const AddPersonDialog = ({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) => {
  const state = useDomain();
  const viewer = useCurrentPerson();
  const { t, lang } = useT();
  const blank = (): GroupFields => ({ department: "Production", siteId: state.sites[0]?.id ?? "", managerId: null, jobTitle: "Animal Caretaker" });
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [language, setLanguage] = useState<Lang>("en");
  const [groups, setGroups] = useState<GroupFields>(blank);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFirstName("");
    setLastName("");
    setEmail("");
    setLanguage("en");
    setGroups(blank());
    setTried(false);
    // Reset the form each time the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const trainings = useMemo(() => trainingsForPerson(state, groups), [state, groups]);
  const valid = firstName.trim().length > 0 && lastName.trim().length > 0;
  const due = formatDate(Date.now() + state.settings.onboardingDays * DAY, lang, true);

  const save = () => {
    setTried(true);
    if (!valid) return;
    let id = "";
    updateDomain((s) => {
      const added = addPerson(s, { firstName, lastName, email, language, ...groups }, viewer);
      id = added.id;
      return added.state;
    });
    toast.success(t("pp.add.toast", { name: `${firstName.trim()} ${lastName.trim()}`, n: trainings.length }));
    onCreated(id);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto" data-testid="pp-add-dialog">
        <DialogHeader>
          <DialogTitle>{t("pp.add")}</DialogTitle>
          <DialogDescription>{t("pp.add.body")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("pp.field.firstName")} htmlFor="pp-first" error={tried && !firstName.trim() ? t("pp.add.required") : undefined}>
            <Input id="pp-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="off" />
          </Field>
          <Field label={t("pp.field.lastName")} htmlFor="pp-last" error={tried && !lastName.trim() ? t("pp.add.required") : undefined}>
            <Input id="pp-last" value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="off" />
          </Field>
          <Field label={t("pp.field.email")} htmlFor="pp-email" help={t("pp.add.emailHelp")}>
            <Input id="pp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
          </Field>
          <Field label={t("pp.col.language")}>
            <Select value={language} onValueChange={(v) => setLanguage(v as Lang)}>
              <SelectTrigger data-testid="pp-add-language"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="en">{t("lang.en")}</SelectItem>
                <SelectItem value="es">{t("lang.es")}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
        <SectionHeader>{t("pp.section.groups")}</SectionHeader>
        <GroupFieldInputs value={groups} onChange={setGroups} />
        <div className="rounded-lg border border-border bg-muted/30 p-3" data-testid="pp-add-preview" data-count={trainings.length} aria-live="polite">
          <p className="text-sm text-foreground">{trainings.length === 0 ? t("pp.add.preview.none") : t("pp.add.preview", { n: trainings.length, days: state.settings.onboardingDays, date: due })}</p>
          {trainings.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {trainings.map((tr) => (
                <li key={tr.id}><StatusBadge tone="muted" label={tr.title[lang]} /></li>
              ))}
            </ul>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("wo.cancel")}</Button>
          <Button onClick={save} data-testid="pp-add-save">{t("pp.add.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
