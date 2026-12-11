import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, CircleHelp, Lightbulb, Pause, Play, RotateCcw, Undo2 } from "lucide-react";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { isCorrectAnswer, type Breakpoint, type Lang, type Training } from "@/domain";
import { formatClock, useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { QuestionCard, type ChoiceMark } from "./QuestionCard";

type Speed = "1" | "4" | "8";

/** How far ahead of the last saved position the video runs before saving again, in video seconds. */
const SAVE_EVERY = 5;

/**
 * The training player (spec 4.1, D8). There is no real footage in the
 * prototype: a timed timeline plays the transcript as captions over a poster
 * panel, and is labelled "Simulated video" on screen.
 *
 * What it enforces is real:
 *  - the viewer can replay anything already watched, but seeking past the
 *    furthest point watched is blocked, with a short message;
 *  - at each break point the video pauses for a question. A wrong answer is
 *    marked wrong, the explanation shows when there is one, and the viewer
 *    picks the correct answer before the video continues. Nothing is scored.
 *
 * The player keeps its own clock; the parent records progress through the
 * callbacks. `initialFurthest` and `answeredIds` are read once, on mount.
 * "Demo speed" is a presenter control so a 60 to 90 second training can be
 * shown in a few seconds.
 */
export const TrainingPlayer = ({
  training,
  lang,
  initialFurthest,
  answeredIds,
  onProgress,
  onAnswer,
  onEnded,
  className,
}: {
  training: Training;
  lang: Lang;
  /** Furthest second already watched (resume point, and the limit for seeking). */
  initialFurthest: number;
  /** Break points already answered; the video does not pause for these again. */
  answeredIds: string[];
  /** Called with the furthest whole second watched: every few seconds, on pause, at a question and at the end. */
  onProgress: (second: number) => void;
  /** Called once per break point, with the first answer given. */
  onAnswer: (breakpointId: string, choiceIds: string[], correct: boolean) => void;
  /** Called when the video reaches the end. */
  onEnded: () => void;
  className?: string;
}) => {
  const { t } = useT();
  const duration = training.video.durationSeconds;
  const startAt = initialFurthest >= duration ? 0 : initialFurthest;

  const [time, setTime] = useState(startAt);
  const [furthest, setFurthest] = useState(Math.min(initialFurthest, duration));
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>("1");
  const [activeBp, setActiveBp] = useState<Breakpoint | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [answered, setAnswered] = useState<string[]>(answeredIds);

  // The clock lives in refs so the interval reads current values without restarting.
  const clock = useRef({ time: startAt, furthest: Math.min(initialFurthest, duration), saved: Math.min(initialFurthest, duration) });
  const answeredRef = useRef(new Set(answeredIds));
  const callbacks = useRef({ onProgress, onEnded });
  callbacks.current = { onProgress, onEnded };
  const questionRef = useRef<HTMLDivElement>(null);

  const save = useCallback(() => {
    const whole = Math.floor(clock.current.furthest);
    if (whole > clock.current.saved) {
      clock.current.saved = whole;
      callbacks.current.onProgress(whole);
    }
  }, []);

  /** Move the clock forward; stops at an unanswered break point or at the end. */
  const advance = useCallback(
    (seconds: number) => {
      const c = clock.current;
      let next = c.time + seconds;
      const bp = training.breakpoints.find((b) => !answeredRef.current.has(b.id) && b.time >= c.time - 1e-6 && b.time <= next);
      let stop: "question" | "end" | null = null;
      if (bp) {
        next = bp.time;
        stop = "question";
      } else if (next >= duration) {
        next = duration;
        stop = "end";
      }
      c.time = next;
      c.furthest = Math.max(c.furthest, next);
      setTime(next);
      setFurthest(c.furthest);
      if (stop) {
        setPlaying(false);
        save();
        if (stop === "question" && bp) setActiveBp(bp);
        else callbacks.current.onEnded();
      } else if (c.furthest - c.saved >= SAVE_EVERY) {
        save();
      }
    },
    [training.breakpoints, duration, save],
  );

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      // A background tab can stall the timer; never jump more than half a second of real time.
      const elapsed = Math.min(0.5, (now - last) / 1000);
      last = now;
      advance(elapsed * Number(speed));
    }, 100);
    return () => window.clearInterval(id);
  }, [playing, speed, advance]);

  // Save the position when the viewer leaves the page mid-video.
  useEffect(() => save, [save]);

  useEffect(() => {
    if (!blocked) return;
    const id = window.setTimeout(() => setBlocked(false), 5000);
    return () => window.clearTimeout(id);
  }, [blocked]);

  useEffect(() => {
    if (activeBp) questionRef.current?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, [activeBp]);

  const ended = time >= duration;

  const play = () => {
    if (activeBp) return;
    if (clock.current.time >= duration) {
      clock.current.time = 0;
      setTime(0);
    }
    setBlocked(false);
    setPlaying(true);
  };

  const pause = () => {
    setPlaying(false);
    save();
  };

  const seek = (target: number) => {
    if (activeBp) return;
    const c = clock.current;
    const limit = c.furthest;
    if (target > limit + 0.5) {
      setBlocked(true);
      c.time = limit;
      setTime(limit);
      return;
    }
    setBlocked(false);
    c.time = Math.max(0, Math.min(target, limit));
    setTime(c.time);
  };

  const segments = training.transcripts[lang];
  const partIndex = Math.max(0, segments.findIndex((s, i) => time < s.end || i === segments.length - 1));
  const caption = segments[partIndex]?.text ?? "";
  const pct = (seconds: number) => `${(Math.min(seconds, duration) / duration) * 100}%`;

  return (
    <div className={cn("space-y-3", className)}>
      <Card className="overflow-hidden">
        {/* ---- Poster panel: stands in for the footage ---- */}
        <div className="relative flex aspect-[4/3] flex-col bg-sidebar text-sidebar-foreground sm:aspect-video">
          <div className="flex items-start justify-between gap-2 p-3">
            <span className="rounded-full bg-black/30 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-white">
              {t("player.simulated")}
            </span>
            {segments.length > 0 && (
              <span className="rounded-full bg-black/30 px-2.5 py-1 text-[11px] font-medium tabular-nums text-white">
                {t("player.part", { n: partIndex + 1, total: segments.length })}
              </span>
            )}
          </div>

          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 px-4 text-center">
            {activeBp ? (
              <>
                <CircleHelp className="h-9 w-9 text-white/90" aria-hidden />
                <p className="text-sm font-medium text-white">{t("player.paused.question")}</p>
              </>
            ) : ended ? (
              <>
                <CheckCircle2 className="h-9 w-9 text-white/90" aria-hidden />
                <p className="text-sm font-medium text-white">{t("player.ended")}</p>
              </>
            ) : (
              <button
                type="button"
                onClick={playing ? pause : play}
                aria-label={playing ? t("player.pause") : t("player.play")}
                className={cn(
                  "flex h-14 w-14 items-center justify-center rounded-full bg-white/15 text-white transition-[transform,background-color,opacity] motion-reduce:transition-none",
                  "hover:bg-white/25 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
                  playing && "opacity-40 hover:opacity-100 focus-visible:opacity-100",
                )}
              >
                {playing ? <Pause className="h-6 w-6" aria-hidden /> : <Play className="ml-0.5 h-6 w-6" aria-hidden />}
              </button>
            )}
          </div>

          {/* Captions: the transcript, in the viewer's language */}
          <p
            lang={lang}
            aria-label={t("player.captions")}
            className="min-h-[4.5rem] bg-black/55 px-4 py-3 text-center text-sm font-medium leading-snug text-white sm:text-base"
          >
            {caption}
          </p>
        </div>

        {/* ---- Scrubber: replay what was watched, no skipping ahead ---- */}
        <div className="px-4 pt-3">
          <div className="relative h-7">
            <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 overflow-hidden rounded-full bg-muted">
              <div className="absolute inset-y-0 left-0 bg-gold/45" style={{ width: pct(furthest) }} />
              <div className="absolute inset-y-0 left-0 bg-brand" style={{ width: pct(time) }} />
            </div>
            {training.breakpoints.map((bp) => (
              <span
                key={bp.id}
                aria-hidden
                className={cn(
                  "absolute top-1/2 h-3.5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full",
                  answered.includes(bp.id) ? "bg-success" : "bg-foreground/70",
                )}
                style={{ left: pct(bp.time) }}
              />
            ))}
            <input
              type="range"
              min={0}
              max={duration}
              step={1}
              value={Math.floor(time)}
              disabled={Boolean(activeBp)}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label={t("player.position")}
              aria-valuetext={t("player.positionValue", { time: formatClock(time), total: formatClock(duration) })}
              className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-brand shadow peer-focus-visible:ring-2 peer-focus-visible:ring-brand/50"
              style={{ left: pct(time) }}
            />
          </div>
          <div className="flex items-center justify-between text-xs tabular-nums text-muted-foreground">
            <span>
              {formatClock(time)} / {formatClock(duration)}
            </span>
            <span>{t("player.watchedTo", { time: formatClock(furthest) })}</span>
          </div>
          <p role="status" aria-live="polite" className={cn("text-sm font-medium text-warning", blocked ? "mt-2" : "sr-only")}>
            {blocked ? t("player.blocked") : ""}
          </p>
        </div>

        {/* ---- Controls ---- */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pb-4 pt-3">
          <Button onClick={playing ? pause : play} disabled={Boolean(activeBp)} className="min-w-28">
            {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
            {playing ? t("player.pause") : t("player.play")}
          </Button>
          <Button variant="outline" size="icon" onClick={() => seek(clock.current.time - 10)} disabled={Boolean(activeBp)} aria-label={t("player.back10")} title={t("player.back10")}>
            <Undo2 aria-hidden />
          </Button>
          <Button variant="outline" size="icon" onClick={() => seek(0)} disabled={Boolean(activeBp)} aria-label={t("player.replay")} title={t("player.replay")}>
            <RotateCcw aria-hidden />
          </Button>
          <div className="ml-auto flex items-center gap-2" title={t("player.speedNote")}>
            <span className="text-xs font-medium text-muted-foreground">{t("player.speed")}</span>
            <SegmentedSwitch<Speed>
              ariaLabel={t("player.speed")}
              value={speed}
              onChange={setSpeed}
              options={[
                { value: "1", label: "×1" },
                { value: "4", label: "×4" },
                { value: "8", label: "×8" },
              ]}
            />
          </div>
        </div>
      </Card>

      {/* ---- In-video question ---- */}
      {activeBp && (
        <div ref={questionRef} className="scroll-mt-20">
          <InVideoQuestion
            key={activeBp.id}
            breakpoint={activeBp}
            lang={lang}
            onFirstAnswer={(ids, correct) => onAnswer(activeBp.id, ids, correct)}
            onContinue={() => {
              answeredRef.current.add(activeBp.id);
              setAnswered([...answeredRef.current]);
              setActiveBp(null);
              setPlaying(true);
            }}
          />
        </div>
      )}
    </div>
  );
};

/**
 * The question the video pauses for. For learning, not scoring: a wrong pick
 * is marked, the explanation shows when the author wrote one, and the viewer
 * chooses again until the answer is right.
 */
const InVideoQuestion = ({
  breakpoint,
  lang,
  onFirstAnswer,
  onContinue,
}: {
  breakpoint: Breakpoint;
  lang: Lang;
  onFirstAnswer: (choiceIds: string[], correct: boolean) => void;
  onContinue: () => void;
}) => {
  const { t } = useT();
  const { question } = breakpoint;
  const [picked, setPicked] = useState<string[]>([]);
  const [wrong, setWrong] = useState<string[]>([]);
  const [state, setState] = useState<"open" | "wrong" | "solved">("open");
  const first = useRef(true);

  const check = () => {
    const correct = isCorrectAnswer(question, picked);
    if (first.current) {
      first.current = false;
      onFirstAnswer(picked, correct);
    }
    if (correct) {
      setState("solved");
      return;
    }
    const missed = picked.filter((id) => !question.correctChoiceIds.includes(id));
    // A multi-select pick can be incomplete without containing a wrong choice.
    setWrong((w) => [...new Set([...w, ...missed])]);
    setPicked((p) => p.filter((id) => !missed.includes(id)));
    setState("wrong");
  };

  const marks: Record<string, ChoiceMark> = {};
  wrong.forEach((id) => (marks[id] = "wrong"));
  if (state === "solved") question.correctChoiceIds.forEach((id) => (marks[id] = "correct"));

  return (
    <Card className="border-gold/50 p-4 animate-fade-in motion-reduce:animate-none sm:p-5">
      <QuestionCard
        question={question}
        lang={lang}
        eyebrow={t("q.practice")}
        value={picked}
        onChange={(ids) => setPicked(ids.filter((id) => !wrong.includes(id)))}
        disabled={state === "solved"}
        marks={marks}
      />

      <div aria-live="polite">
        {state === "wrong" && (
          <div className="mt-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">
            <p className="font-medium text-destructive">{t("q.wrong")}</p>
            {question.explanation && (
              <p className="mt-1.5 flex items-start gap-2 text-foreground">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden />
                <span>{question.explanation[lang]}</span>
              </p>
            )}
            <p className="mt-1.5 text-muted-foreground">{t("q.wrong.retry")}</p>
          </div>
        )}
        {state === "solved" && (
          <div className="mt-3 flex items-center gap-2 text-sm font-medium text-success">
            <CheckCircle2 className="h-4 w-4" aria-hidden />
            {t("q.correct")}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {state === "solved" ? (
          <Button onClick={onContinue}>
            <Play aria-hidden />
            {t("q.continue")}
          </Button>
        ) : (
          <Button onClick={check} disabled={picked.length === 0}>
            {t("q.check")}
          </Button>
        )}
        <StatusBadge tone="muted" label={t("player.paused.question")} />
      </div>
    </Card>
  );
};
