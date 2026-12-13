import type { ReactNode } from "react";
import { Bell, Mail, MessageSquare } from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { cn } from "@/lib/utils";

/**
 * How one alert looks on each channel (request: "email, text, and push
 * notifications"). Drawings only: nothing is sent, and every caller labels the
 * preview Simulated. All text comes in through props, already translated.
 */

const Frame = ({ icon, label, badge, children, className, testId }: { icon: ReactNode; label: ReactNode; badge?: ReactNode; children: ReactNode; className?: string; testId?: string }) => (
  <section data-testid={testId} className={cn("rounded-lg border border-border bg-card", className)}>
    <header className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
      {icon}
      <span className="flex-1">{label}</span>
      {badge}
    </header>
    <div className="p-3">{children}</div>
  </section>
);

/** A short email: from, to, subject, a few lines and one button. */
export const EmailPreview = ({
  label, badge, from, toLabel, to, subject, lines, action, onAction, testId,
}: {
  label: ReactNode; badge?: ReactNode; from: string; toLabel: string; to: string; subject: string; lines: string[]; action?: string;
  /** Makes the email's button a real one (the simulated sign-in link). */
  onAction?: () => void; testId?: string;
}) => (
  <Frame icon={<Mail className="h-3.5 w-3.5" aria-hidden />} label={label} badge={badge} testId={testId}>
    <p className="text-xs text-muted-foreground">{from}</p>
    <p className="text-xs text-muted-foreground">{toLabel} {to}</p>
    <p className="mt-2 text-sm font-semibold text-foreground" data-part="subject">{subject}</p>
    <div className="mt-2 space-y-1 text-sm text-foreground" data-part="body">
      {lines.map((line) => <p key={line}>{line}</p>)}
    </div>
    {action && onAction ? (
      <button
        type="button"
        onClick={onAction}
        data-part="action"
        className="mt-3 inline-flex rounded-md bg-brand px-4 py-2 text-sm font-medium text-brand-foreground transition-colors hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2 active:scale-[0.99] motion-reduce:transition-none"
      >
        {action}
      </button>
    ) : action ? (
      <span className="mt-3 inline-flex rounded-md bg-brand px-3 py-1.5 text-xs font-medium text-brand-foreground">{action}</span>
    ) : null}
  </Frame>
);

/** A text message bubble, with its length against one SMS segment. */
export const TextPreview = ({ label, badge, sender, text, lengthNote, testId }: { label: ReactNode; badge?: ReactNode; sender: string; text: string; lengthNote?: string; testId?: string }) => (
  <Frame icon={<MessageSquare className="h-3.5 w-3.5" aria-hidden />} label={label} badge={badge} testId={testId}>
    <p className="text-center text-xs text-muted-foreground">{sender}</p>
    <p className="mt-2 max-w-[22rem] rounded-2xl rounded-bl-sm bg-muted px-3 py-2 text-sm text-foreground" data-part="body">{text}</p>
    {lengthNote && <p className="mt-1.5 text-xs tabular-nums text-muted-foreground">{lengthNote}</p>}
  </Frame>
);

/** A push notification drawn on a phone lock screen. */
export const PushPreview = ({
  label, badge, clock, date, appName, when, title, body, testId,
}: {
  label: ReactNode; badge?: ReactNode; clock: string; date: string; appName: string; when: string; title: string; body: string; testId?: string;
}) => (
  <Frame icon={<Bell className="h-3.5 w-3.5" aria-hidden />} label={label} badge={badge} testId={testId}>
    <div className="mx-auto w-full max-w-[20rem] rounded-[1.75rem] border-4 border-foreground/80 bg-brand px-3 pb-5 pt-4 text-white shadow-md">
      <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-white/30" aria-hidden />
      <p className="text-center text-xs text-white/80">{date}</p>
      <p className="text-center font-heading text-4xl font-light tabular-nums">{clock}</p>
      <div className="mt-4 animate-in fade-in slide-in-from-top-2 rounded-2xl bg-white/95 p-3 text-foreground shadow-lg duration-500 motion-reduce:animate-none" data-part="notification">
        <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-muted-foreground">
          <AppLogo mark="passel" className="h-4 w-4" />
          <span className="flex-1">{appName}</span>
          <span className="normal-case">{when}</span>
        </div>
        <p className="mt-1 text-sm font-semibold leading-snug" data-part="title">{title}</p>
        <p className="text-sm leading-snug" data-part="body">{body}</p>
      </div>
    </div>
  </Frame>
);
