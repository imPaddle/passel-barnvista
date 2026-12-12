import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CalendarClock, Check, CheckCircle2, Circle, Eye, FileQuestion, FileVideo, Loader2, Pencil, RotateCcw, Send, Smartphone, Trash2, UploadCloud, Users } from "lucide-react";
import { BackLink } from "@/components/BackLink";
import { CollapsibleCard } from "@/components/CollapsibleCard";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { Field } from "@/components/Field";
import { FilterPill } from "@/components/FilterPill";
import { MeterBar } from "@/components/MeterBar";
import { MultiSelectList, type MultiSelectOption } from "@/components/MultiSelectList";
import { PageHeader } from "@/components/PageHeader";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { StatusBadge } from "@/components/StatusBadge";
import { QuestionCard } from "@/components/training/QuestionCard";
import { TrainingPlayer } from "@/components/training/TrainingPlayer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  blankDraft,
  directReports,
  discardDraft,
  dueDateFor,
  DUE_IN_OPTIONS,
  EXPIRATION_OPTIONS,
  fullName,
  getDomain,
  hasVideo,
  newDraftId,
  openDraftFor,
  peopleAffected,
  publishBlockers,
  publishTraining,
  ruleValues,
  SAMPLE_VIDEO,
  saveTraining,
  setTranscriptLine,
  TRAINING_CATEGORIES,
  updateDomain,
  useCurrentPerson,
  useDomain,
  withRuleValues,
  withUploadedVideo,
  type DemoState,
  type GroupField,
  type Lang,
  type PublishBlocker,
  type Training,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { categoryLabel, departmentLabel, formatClock, formatDate, jobTitleLabel, useLength, useT, type StringKey } from "@/i18n";
import { cn } from "@/lib/utils";
import { BuilderSection, EndTestSection, InVideoQuestions, SimulatedBadge, type UpdateDraft } from "./BuilderParts";

/** How long after the last change a draft is saved, in ms. */
const SAVE_AFTER = 400;

type Phase = "idle" | "uploading" | "transcribing" | "translating" | "suggesting" | "ready";
const PIPELINE: Phase[] = ["uploading", "transcribing", "translating", "suggesting"];
/** How long each staged step after the upload takes, in ms. */
const STEP_MS = 750;

/**
 * Create a training, Modernized (spec 4.2, the headline). One screen for what
 * is five admin screens today: add a video, review the generated English and
 * Spanish transcripts, accept or adjust the suggested in-video questions, set
 * up an optional end test, name it, pick who gets it, preview and publish.
 *
 * The draft is saved as you go: coming back to this screen picks it up again.
 * Upload, transcription, translation and the suggestions are staged and
 * labelled Simulated (D9); publishing really does assign the training, so it
 * shows up in My training for everyone in the chosen groups.
 */
export const CreateTrainingModern = () => {
  const { id } = useParams();
  const person = useCurrentPerson();
  const [round, setRound] = useState(0);
  // A fresh builder per training, per person and after "Create another".
  return <Builder key={`${id ?? "new"}-${person.id}-${round}`} editId={id} onStartOver={() => setRound((n) => n + 1)} />;
};

const Builder = ({ editId, onStartOver }: { editId?: string; onStartOver: () => void }) => {
  const state = useDomain();
  const person = useCurrentPerson();
  const to = useScreenTo();
  const { t, lang } = useT();
  const length = useLength();

  const [draft, setDraft] = useState<Training | null>(() => {
    const now = getDomain();
    if (editId) return now.trainings.find((x) => x.id === editId) ?? null;
    return openDraftFor(now, person.id) ?? blankDraft(newDraftId(), person.id);
  });
  const [phase, setPhase] = useState<Phase>(() => (draft && hasVideo(draft) ? "ready" : "idle"));
  const [progress, setProgress] = useState(0);
  const [fileName, setFileName] = useState("");
  const [dragging, setDragging] = useState(false);
  const [transcriptLang, setTranscriptLang] = useState<Lang>(lang);
  const [groupField, setGroupField] = useState<GroupField>("department");
  const [previewing, setPreviewing] = useState(false);
  const [previewLang, setPreviewLang] = useState<Lang>(lang);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [publishTried, setPublishTried] = useState(false);
  const [published, setPublished] = useState<{ id: string; people: number; spanish: number; dueDate: string } | null>(null);

  // ---- Saving as you go (drafts only; a published training changes on "Save changes") ----
  const saved = useRef(draft);
  const latest = useRef(draft);
  latest.current = draft;
  const closed = useRef(false);
  const [savedOnce, setSavedOnce] = useState(false);

  useEffect(() => {
    if (!draft || draft.status !== "draft" || draft === saved.current || closed.current) return;
    const timer = window.setTimeout(() => {
      // Published or discarded while this save was waiting: the draft must not come back.
      if (closed.current) return;
      saved.current = draft;
      updateDomain((s) => saveTraining(s, draft));
      setSavedOnce(true);
    }, SAVE_AFTER);
    return () => window.clearTimeout(timer);
  }, [draft]);

  // Leaving the screen with a change still waiting: save it now.
  useEffect(
    () => () => {
      const pending = latest.current;
      if (pending && pending.status === "draft" && pending !== saved.current && !closed.current) updateDomain((s) => saveTraining(s, pending));
    },
    [],
  );

  const update: UpdateDraft = (fn) => setDraft((d) => (d ? fn(d) : d));

  // ---- The staged upload: progress, then transcript, translation, suggestions ----
  useEffect(() => {
    if (phase === "uploading") {
      const timer = window.setInterval(() => setProgress((p) => Math.min(100, p + 9)), 110);
      return () => window.clearInterval(timer);
    }
    if (phase === "transcribing" || phase === "translating" || phase === "suggesting") {
      const timer = window.setTimeout(() => {
        if (phase === "suggesting") {
          update((d) => withUploadedVideo(d, fileName || SAMPLE_VIDEO.fileName));
          setPhase("ready");
        } else setPhase(phase === "transcribing" ? "translating" : "suggesting");
      }, STEP_MS);
      return () => window.clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the steps advance on `phase` alone
  }, [phase]);

  useEffect(() => {
    if (phase === "uploading" && progress >= 100) setPhase("transcribing");
  }, [phase, progress]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [previewing, published]);

  const affected = useMemo(() => (draft ? peopleAffected(state, draft.assignTo) : []), [state, draft]);

  if (!draft) {
    return (
      <>
        <BackLink to={to("/training/new")}>{t("nav.createTraining")}</BackLink>
        <EmptyState icon={<FileQuestion className="h-8 w-8" />} title={t("tt.notFound.title")} message={t("ct.notFound")} />
      </>
    );
  }

  const isDraft = draft.status === "draft";
  const video = hasVideo(draft);
  const busy = phase !== "idle" && phase !== "ready";
  const blockers = publishBlockers(state, draft);
  const pendingSuggestions = draft.builder?.suggestions.length ?? 0;
  const dueDate = dueDateFor(draft);
  const spanish = affected.filter((p) => p.language === "es").length;

  const startUpload = (name: string) => {
    setFileName(name);
    setProgress(0);
    setPhase("uploading");
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && !busy) startUpload(file.name);
  };

  const publish = () => {
    setPublishTried(true);
    if (blockers.length > 0) return;
    closed.current = true;
    const before = new Set(getDomain().assignments.filter((a) => a.trainingId === draft.id && !a.superseded).map((a) => a.personId));
    updateDomain((s) => publishTraining(s, draft));
    const added = affected.filter((p) => !before.has(p.id));
    setPublished({ id: draft.id, people: isDraft ? affected.length : added.length, spanish: (isDraft ? affected : added).filter((p) => p.language === "es").length, dueDate });
  };

  const discard = () => {
    closed.current = true;
    updateDomain((s) => discardDraft(s, draft.id));
    onStartOver();
  };

  // ---- Published: what happened, and where to see it ----
  if (published) {
    return (
      <>
        <PageHeader title={t("nav.createTraining")} className="mb-6" />
        <Card className="mx-auto max-w-2xl p-6 text-center animate-fade-in motion-reduce:animate-none sm:p-8">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/15 text-success">
            <CheckCircle2 className="h-7 w-7" aria-hidden />
          </span>
          <h2 className="mt-4 text-xl font-medium tracking-tight text-foreground text-balance">
            {t(isDraft ? "ct.done.title" : "ct.done.titleUpdated", { title: draft.title[lang] || draft.title.en || draft.title.es })}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {isDraft
              ? t(published.people === 1 ? "ct.done.assigned.one" : "ct.done.assigned.many", { n: published.people, date: formatDate(published.dueDate, lang) })
              : published.people > 0
                ? t(published.people === 1 ? "ct.done.added.one" : "ct.done.added.many", { n: published.people, date: formatDate(published.dueDate, lang) })
                : t("ct.done.updated")}
          </p>
          {published.spanish > 0 && <p className="mt-1 text-sm text-muted-foreground">{t(published.spanish === 1 ? "ct.done.spanish.one" : "ct.done.spanish.many", { n: published.spanish })}</p>}
          <p className="mt-1 text-sm text-muted-foreground">{t("ct.done.where")}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link to={to(`/training/${published.id}`)}>
                <Eye aria-hidden />
                {t("ct.done.open")}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to={to(`/training/${published.id}/edit`)}>
                <Pencil aria-hidden />
                {t("ct.done.edit")}
              </Link>
            </Button>
            {editId ? (
              <Button asChild variant="outline">
                <Link to={to("/training/new")}>{t("ct.done.another")}</Link>
              </Button>
            ) : (
              <Button variant="outline" onClick={onStartOver}>{t("ct.done.another")}</Button>
            )}
          </div>
        </Card>
      </>
    );
  }

  // ---- Preview as an employee: the real player and questions, nothing recorded ----
  if (previewing) {
    return (
      <>
        <button
          type="button"
          onClick={() => setPreviewing(false)}
          className="mb-4 inline-flex items-center gap-1.5 rounded text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {t("ct.preview.back")}
        </button>
        <PageHeader
          eyebrow={t("ct.preview.eyebrow")}
          title={draft.title[previewLang] || draft.title.en || draft.title.es || t("ct.untitled")}
          subtitle={draft.description[previewLang] || draft.description.en || draft.description.es}
          actions={
            <SegmentedSwitch<Lang>
              ariaLabel={t("tt.language")}
              value={previewLang}
              onChange={setPreviewLang}
              size="md"
              options={[
                { value: "en", label: "English" },
                { value: "es", label: "Español" },
              ]}
            />
          }
          className="mb-4"
        />
        <p className="mb-4 flex items-start gap-2 rounded-lg border border-info/40 bg-info/10 px-3 py-2 text-sm text-foreground">
          <Eye className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden />
          {t("ct.preview.note")}
        </p>
        <div className="mx-auto max-w-3xl space-y-4">
          <TrainingPlayer
            key={previewLang}
            training={draft}
            lang={previewLang}
            initialFurthest={0}
            answeredIds={[]}
            onProgress={() => {}}
            onAnswer={() => {}}
            onEnded={() => {}}
          />
          {draft.endTest && draft.endTest.questions.length > 0 && (
            <Card className="space-y-5 p-4 sm:p-5">
              <div>
                <h2 className="text-base font-medium tracking-tight text-foreground">{t("test.title")}</h2>
                <p className="text-sm text-muted-foreground">{t("test.intro", { n: draft.endTest.questions.length, passing: draft.endTest.passingPercent })}</p>
              </div>
              {draft.endTest.questions.map((q, i) => (
                <PreviewQuestion key={`${q.id}-${previewLang}`} eyebrow={t("q.number", { n: i + 1, total: draft.endTest!.questions.length })} question={q} lang={previewLang} />
              ))}
            </Card>
          )}
          <Button variant="outline" onClick={() => setPreviewing(false)}>
            <ArrowLeft aria-hidden />
            {t("ct.preview.back")}
          </Button>
        </div>
      </>
    );
  }

  // ---- The builder ----
  const groupOptions = optionsFor(state, groupField, lang);
  const checklist: { key: string; label: string; ok: boolean; optional?: boolean }[] = [
    { key: "video", label: video ? t("ct.check.video", { length: length(draft.video.durationSeconds) }) : t("ct.check.video.missing"), ok: video },
    { key: "transcripts", label: t(video ? "ct.check.transcripts" : "ct.check.transcripts.missing"), ok: video },
    {
      key: "questions", optional: true, ok: draft.breakpoints.length > 0,
      label: draft.breakpoints.length === 0 ? t("ct.check.questions.none") : draft.breakpoints.length === 1 ? t("ct.check.questions.one") : t("ct.check.questions.many", { n: draft.breakpoints.length }),
    },
    {
      key: "test", optional: true, ok: Boolean(draft.endTest && draft.endTest.questions.length > 0),
      label: draft.endTest ? t("ct.check.test", { n: draft.endTest.questions.length, passing: draft.endTest.passingPercent }) : t("ct.check.test.none"),
    },
    { key: "title", label: t(blockers.includes("title") ? "ct.check.title.missing" : "ct.check.title"), ok: !blockers.includes("title") },
    {
      key: "assign", ok: affected.length > 0,
      label: affected.length === 0 ? t("ct.check.assign.missing") : affected.length === 1 ? t("ct.check.assign.one") : t("ct.check.assign.many", { n: affected.length }),
    },
  ];
  const blockerText: Record<PublishBlocker, StringKey> = {
    video: "ct.blocker.video",
    title: "ct.blocker.title",
    assign: "ct.blocker.assign",
    testEmpty: "ct.blocker.testEmpty",
  };

  return (
    <>
      {editId && <BackLink to={to("/training/new")}>{t("nav.createTraining")}</BackLink>}
      <PageHeader
        title={editId ? t("ct.title.edit") : t("nav.createTraining")}
        subtitle={t("ct.subtitle")}
        actions={
          isDraft ? (
            <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground" role="status">
              {savedOnce || state.trainings.some((x) => x.id === draft.id) ? (
                <>
                  <Check className="h-4 w-4 text-success" aria-hidden />
                  {t("ct.saved")}
                </>
              ) : (
                t("ct.notSavedYet")
              )}
            </span>
          ) : (
            <StatusBadge tone="success" label={t("ct.status.published")} />
          )
        }
        className="mb-6"
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
        <div className="min-w-0 space-y-5">
          {/* 1. Video */}
          <BuilderSection n={1} title={t("ct.s1.title")} hint={t("ct.s1.hint")} done={video && !busy}>
            {busy ? (
              <div className="space-y-3" role="status" aria-live="polite">
                <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <FileVideo className="h-4 w-4 text-brand" aria-hidden />
                  <span className="min-w-0 truncate">{fileName}</span>
                  <SimulatedBadge />
                </p>
                <MeterBar value={phase === "uploading" ? progress : 100} tone="brand" label={t("ct.s1.uploading")} />
                <ol className="grid gap-1.5 text-sm sm:grid-cols-2">
                  {PIPELINE.map((step) => {
                    const at = PIPELINE.indexOf(step);
                    const now = PIPELINE.indexOf(phase);
                    return (
                      <li key={step} className={cn("flex items-center gap-2", at > now ? "text-muted-foreground" : "text-foreground")}>
                        {at < now ? <Check className="h-4 w-4 text-success" aria-hidden /> : at === now ? <Loader2 className="h-4 w-4 animate-spin text-brand motion-reduce:animate-none" aria-hidden /> : <Circle className="h-4 w-4" aria-hidden />}
                        {t(`ct.s1.step.${step}` as StringKey)}
                      </li>
                    );
                  })}
                </ol>
              </div>
            ) : video ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
                  <FileVideo className="h-5 w-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{draft.video.fileName}</p>
                  <p className="text-sm text-muted-foreground">{t("ct.s1.ready", { length: length(draft.video.durationSeconds) })}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => startUpload(SAMPLE_VIDEO.fileName)}>
                  <RotateCcw aria-hidden />
                  {t("ct.s1.replace")}
                </Button>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                className={cn(
                  "rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors motion-reduce:transition-none",
                  dragging ? "border-brand bg-brand/5" : "border-border",
                )}
              >
                <UploadCloud className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
                <p className="mt-2 text-sm font-medium text-foreground">{t("ct.s1.drop")}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{t("ct.s1.dropHelp")}</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Button onClick={() => startUpload(SAMPLE_VIDEO.fileName)}>
                    <Smartphone aria-hidden />
                    {t("ct.s1.sample")}
                  </Button>
                  <Button asChild variant="outline">
                    <label className="cursor-pointer focus-within:ring-2 focus-within:ring-brand/40">
                      <input
                        type="file"
                        accept="video/*"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) startUpload(file.name);
                        }}
                      />
                      {t("ct.s1.choose")}
                    </label>
                  </Button>
                </div>
              </div>
            )}
            <p className="mt-3 text-xs text-muted-foreground">{t("ct.s1.simulatedNote")}</p>
          </BuilderSection>

          {/* 2. Transcripts */}
          <BuilderSection n={2} title={t("ct.s2.title")} hint={t("ct.s2.hint")} done={video && !busy} badge={video && !busy ? <SimulatedBadge /> : undefined}>
            {!video || busy ? (
              <Waiting text={t(busy ? "ct.waiting.working" : "ct.waiting.video")} busy={busy} />
            ) : (
              <>
                <div className="mb-3 md:hidden">
                  <SegmentedSwitch<Lang>
                    ariaLabel={t("ct.s2.show")}
                    value={transcriptLang}
                    onChange={setTranscriptLang}
                    size="md"
                    options={[
                      { value: "en", label: "English" },
                      { value: "es", label: "Español" },
                    ]}
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  {(["en", "es"] as Lang[]).map((tl) => (
                    <div key={tl} className={cn("min-w-0", tl !== transcriptLang && "hidden md:block")}>
                      <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        {tl === "en" ? "English" : "Español"}
                        {tl !== draft.video.sourceLanguage && <span className="normal-case tracking-normal"> · {t("ct.s2.translated")}</span>}
                      </p>
                      <ol className="space-y-2">
                        {draft.transcripts[tl].map((seg, i) => (
                          <li key={seg.start} className="flex gap-2">
                            <span className="w-9 shrink-0 pt-2 text-right text-xs tabular-nums text-muted-foreground">{formatClock(seg.start)}</span>
                            <Textarea
                              rows={3}
                              lang={tl}
                              value={seg.text}
                              onChange={(e) => update((d) => setTranscriptLine(d, tl, i, e.target.value))}
                              aria-label={t("ct.s2.lineLabel", { time: formatClock(seg.start), language: tl === "en" ? "English" : "Español" })}
                              className="min-h-0 flex-1 resize-y py-1.5 text-sm [field-sizing:content]"
                            />
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              </>
            )}
          </BuilderSection>

          {/* 3. In-video questions */}
          <BuilderSection
            n={3}
            title={t("ct.s3.title")}
            hint={t("ct.s3.hint")}
            done={draft.breakpoints.length > 0 && pendingSuggestions === 0}
            badge={pendingSuggestions > 0 ? <SimulatedBadge /> : undefined}
          >
            {!video || busy ? <Waiting text={t(busy ? "ct.waiting.working" : "ct.waiting.video")} busy={busy} /> : <InVideoQuestions draft={draft} lang={lang} update={update} />}
          </BuilderSection>

          {/* 4. End test */}
          <BuilderSection n={4} title={t("ct.s4.title")} hint={t("ct.s4.hint")} done={Boolean(draft.endTest && draft.endTest.questions.length > 0)}>
            <EndTestSection draft={draft} lang={lang} update={update} />
          </BuilderSection>

          {/* 5. Details */}
          <BuilderSection
            n={5}
            title={t("ct.s5.title")}
            hint={t("ct.s5.hint")}
            done={!blockers.includes("title")}
            badge={draft.builder?.detailsSuggested ? <SimulatedBadge /> : undefined}
          >
            {draft.builder?.detailsSuggested && <p className="mb-3 text-xs text-muted-foreground">{t("ct.s5.suggested")}</p>}
            <div className="grid gap-4 md:grid-cols-2">
              {(["en", "es"] as Lang[]).map((tl) => (
                <Field
                  key={tl}
                  label={t(tl === "en" ? "ct.s5.titleEn" : "ct.s5.titleEs")}
                  htmlFor={`ct-title-${tl}`}
                  error={publishTried && blockers.includes("title") && tl === lang ? t("ct.blocker.title") : undefined}
                >
                  <Input
                    id={`ct-title-${tl}`}
                    lang={tl}
                    value={draft.title[tl]}
                    onChange={(e) => update((d) => ({ ...d, title: { ...d.title, [tl]: e.target.value }, builder: d.builder ? { ...d.builder, detailsSuggested: false } : d.builder }))}
                  />
                </Field>
              ))}
              {(["en", "es"] as Lang[]).map((tl) => (
                <Field key={tl} label={t(tl === "en" ? "ct.s5.descEn" : "ct.s5.descEs")} htmlFor={`ct-desc-${tl}`}>
                  <Textarea
                    id={`ct-desc-${tl}`}
                    rows={2}
                    lang={tl}
                    value={draft.description[tl]}
                    onChange={(e) => update((d) => ({ ...d, description: { ...d.description, [tl]: e.target.value } }))}
                  />
                </Field>
              ))}
              <Field label={t("ct.s5.category")} htmlFor="ct-category">
                <Select value={draft.category} onValueChange={(v) => update((d) => ({ ...d, category: v }))}>
                  <SelectTrigger id="ct-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TRAINING_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>{categoryLabel(c, lang)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("ct.s5.expiration")} htmlFor="ct-expiration" help={t("ct.s5.expiration.help")}>
                <Select value={String(draft.expirationDays)} onValueChange={(v) => update((d) => ({ ...d, expirationDays: Number(v) }))}>
                  <SelectTrigger id="ct-expiration">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPIRATION_OPTIONS.map((days) => (
                      <SelectItem key={days} value={String(days)}>{t(`ct.expiration.${days}` as StringKey)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </BuilderSection>

          {/* 6. Assign */}
          <BuilderSection n={6} title={t("ct.s6.title")} hint={t("ct.s6.hint")} done={affected.length > 0}>
            <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={t("ct.s6.groupBy")}>
              {GROUP_FIELDS.map((field) => (
                <FilterPill key={field} active={groupField === field} onClick={() => setGroupField(field)} count={ruleValues(draft.assignTo, field).length || undefined}>
                  {t(`ct.group.${field}` as StringKey)}
                </FilterPill>
              ))}
            </div>
            <MultiSelectList
              key={groupField}
              options={groupOptions}
              selected={ruleValues(draft.assignTo, groupField)}
              onChange={(values) => update((d) => ({ ...d, assignTo: withRuleValues(d.assignTo, groupField, values) }))}
              searchable={groupOptions.length > 8}
              searchPlaceholder={t("ct.s6.search")}
              countLabel={(n, total) => t("ct.s6.selected", { n, total })}
              selectAllLabel={t("ct.s6.selectAll")}
              clearAllLabel={t("ct.s6.clearAll")}
              emptyLabel={t("ct.s6.empty")}
              maxHeightClass="max-h-56"
            />

            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg border border-border bg-muted/30 p-3 sm:p-4" aria-live="polite">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
                  <Users className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <p className="text-2xl font-semibold tabular-nums leading-none text-foreground" data-testid="ct-affected">{affected.length}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{t(affected.length === 1 ? "ct.s6.count.one" : "ct.s6.count.many")}</p>
                </div>
              </div>
              {affected.length > 0 && <p className="text-sm text-muted-foreground">{t(spanish === 1 ? "ct.s6.spanish.one" : "ct.s6.spanish.many", { n: spanish })}</p>}
              <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                <label htmlFor="ct-due" className="text-sm text-foreground">{t("ct.s6.dueWithin")}</label>
                <Select value={String(draft.dueInDays ?? 30)} onValueChange={(v) => update((d) => ({ ...d, dueInDays: Number(v) }))}>
                  <SelectTrigger id="ct-due" className="w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DUE_IN_OPTIONS.map((days) => (
                      <SelectItem key={days} value={String(days)}>{t("common.days.many", { n: days })}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {draft.assignTo.length > 0 && <p className="mt-2 text-xs text-muted-foreground">{t("ct.s6.rule")}</p>}
          </BuilderSection>
        </div>

        {/* 7. Preview and publish: a rail beside the sections on a laptop, the last section on a phone */}
        <Card className="p-4 sm:p-5 lg:sticky lg:top-20">
          <section aria-labelledby="ct-section-7">
            <div className="mb-3 flex items-center gap-3">
              <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-semibold tabular-nums text-brand-foreground">7</span>
              <h2 id="ct-section-7" className="text-base font-medium tracking-tight text-foreground">{t("ct.s7.title")}</h2>
            </div>
            <ul className="space-y-2 text-sm">
              {checklist.map((item) => (
                <li key={item.key} className="flex items-start gap-2">
                  {item.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden /> : <Circle className={cn("mt-0.5 h-4 w-4 shrink-0", item.optional ? "text-muted-foreground/60" : "text-warning")} aria-hidden />}
                  <span className={cn("min-w-0", item.ok ? "text-foreground" : "text-muted-foreground")}>
                    {item.label}
                    {item.optional && !item.ok && <span className="text-xs"> · {t("ct.optional")}</span>}
                  </span>
                </li>
              ))}
            </ul>
            {affected.length > 0 && (
              <p className="mt-3 flex items-center gap-1.5 text-sm text-foreground">
                <CalendarClock className="h-4 w-4 text-muted-foreground" aria-hidden />
                {t("ct.s7.due", { date: formatDate(dueDate, lang) })}
              </p>
            )}
            {pendingSuggestions > 0 && (
              <p className="mt-3 text-xs text-muted-foreground">{t(pendingSuggestions === 1 ? "ct.s7.pending.one" : "ct.s7.pending.many", { n: pendingSuggestions })}</p>
            )}
            {publishTried && blockers.length > 0 && (
              <ul role="alert" className="mt-3 space-y-1 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {blockers.map((b) => (
                  <li key={b}>{t(blockerText[b])}</li>
                ))}
              </ul>
            )}
            <div className="mt-4 grid gap-2">
              <Button variant="outline" disabled={!video || busy} onClick={() => { setPreviewLang(lang); setPreviewing(true); }}>
                <Eye aria-hidden />
                {t("ct.s7.preview")}
              </Button>
              <Button disabled={busy} onClick={publish}>
                <Send aria-hidden />
                {t(isDraft ? "ct.s7.publish" : "ct.s7.saveChanges")}
              </Button>
              {isDraft && (video || state.trainings.some((x) => x.id === draft.id)) && (
                <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirmDiscard(true)}>
                  <Trash2 aria-hidden />
                  {t("ct.s7.discard")}
                </Button>
              )}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{t("ct.s7.reviewer")}</p>
          </section>
        </Card>
      </div>

      {!editId && <ManagedTrainings state={state} personId={person.id} isAdmin={person.role === "admin"} />}

      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title={t("ct.discard.title")}
        description={t("ct.discard.body")}
        confirmLabel={t("ct.s7.discard")}
        cancelLabel={t("qe.cancel")}
        destructive
        onConfirm={discard}
      />
    </>
  );
};

const GROUP_FIELDS: GroupField[] = ["department", "location", "manager", "jobTitle"];

/** The values of a grouping field that people actually have, each with its head count. */
const optionsFor = (state: DemoState, field: GroupField, lang: Lang): MultiSelectOption[] => {
  const active = state.people.filter((p) => p.status === "active");
  const count = new Map<string, number>();
  for (const p of active) {
    const value = field === "department" ? p.department : field === "location" ? p.siteId : field === "manager" ? p.managerId : p.jobTitle;
    if (value) count.set(value, (count.get(value) ?? 0) + 1);
  }
  const trailing = (n: number) => <span className="text-xs tabular-nums text-muted-foreground">{n}</span>;
  const options: MultiSelectOption[] = [...count.entries()].map(([value, n]) => {
    if (field === "location") return { id: value, label: state.sites.find((s) => s.id === value)?.name ?? value, trailing: trailing(n) };
    if (field === "manager") {
      const manager = state.people.find((p) => p.id === value);
      return { id: value, label: manager ? fullName(manager) : value, description: manager ? jobTitleLabel(manager.jobTitle, lang) : undefined, trailing: trailing(directReports(state, value).length) };
    }
    return { id: value, label: field === "department" ? departmentLabel(value, lang) : jobTitleLabel(value, lang), trailing: trailing(n) };
  });
  return options.sort((a, b) => a.label.localeCompare(b.label, lang, { numeric: true }));
};

const Waiting = ({ text, busy }: { text: string; busy: boolean }) => (
  <p className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-border px-3 py-5 text-center text-sm text-muted-foreground">
    {busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />}
    {text}
  </p>
);

/** A test question in the preview: answerable, never recorded or scored. */
const PreviewQuestion = ({ question, lang, eyebrow }: { question: Training["breakpoints"][number]["question"]; lang: Lang; eyebrow: string }) => {
  const [value, setValue] = useState<string[]>([]);
  return <QuestionCard question={question} lang={lang} value={value} onChange={setValue} eyebrow={eyebrow} />;
};

/** The trainings this person can open in the builder: their own for a manager, every one for an admin. */
const ManagedTrainings = ({ state, personId, isAdmin }: { state: DemoState; personId: string; isAdmin: boolean }) => {
  const { t, lang } = useT();
  const to = useScreenTo();
  const rows = state.trainings
    .filter((x) => x.status === "published" && (isAdmin || x.createdById === personId))
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  if (rows.length === 0) return null;
  return (
    <CollapsibleCard title={t("ct.managed.title")} description={t(isAdmin ? "ct.managed.admin" : "ct.managed.mine", { n: rows.length })} className="mt-5" contentClassName="p-0">
      <ul className="divide-y divide-border border-t border-border">
        {rows.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-6">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{x.title[lang]}</p>
              <p className="text-xs text-muted-foreground">
                {categoryLabel(x.category, lang)}
                {x.publishedAt && <> · {t("ct.managed.published", { date: formatDate(x.publishedAt, lang, true) })}</>}
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to={to(`/training/${x.id}/edit`)} aria-label={t("ct.managed.editLabel", { title: x.title[lang] })}>
                <Pencil aria-hidden />
                {t("ct.edit")}
              </Link>
            </Button>
          </li>
        ))}
      </ul>
    </CollapsibleCard>
  );
};
