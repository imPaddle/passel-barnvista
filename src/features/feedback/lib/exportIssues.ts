import JSZip from "jszip";
import { supabase } from "./client";
import type { IssueListItem } from "../hooks/useIssues";
import { MODULE_BY_KEY } from "./modules";
import type { PinData } from "./pin";
import type { Profile, Project } from "./types";

interface ExportComment {
  body: string;
  is_system: boolean;
  created_at: string;
  author_name: string;
}

interface ExportIssue extends IssueListItem {
  body: string | null;
  pin?: PinData;
  screenshotBlob?: Blob;
  screenshotPath?: string;
  comments: ExportComment[];
}

interface IssueContext {
  route?: string;
  persona?: string;
  viewport?: { width?: number; height?: number };
  app_version?: string;
}

// Collapse a multi-line value to a single line so Markdown bullets stay intact.
const oneLine = (value: unknown): string => String(value ?? "").replace(/\s*\n\s*/g, " ").trim();

const blobExt = (blob: Blob): string => {
  if (blob.type.includes("png")) return "png";
  if (blob.type.includes("webp")) return "webp";
  return "jpg";
};

// Best-effort: a screenshot that fails to fetch leaves the issue without an
// image rather than aborting the whole export.
const fetchBlob = async (url: string): Promise<Blob | undefined> => {
  try {
    const res = await fetch(url);
    if (!res.ok) return undefined;
    return await res.blob();
  } catch {
    return undefined;
  }
};

// Pull full detail (body, comments, screenshots) for the already-filtered list.
const gatherIssues = async (issues: IssueListItem[]): Promise<ExportIssue[]> => {
  const issueIds = issues.map((i) => i.id);

  const fullById = new Map<string, { body: string | null; context: Record<string, unknown> }>();
  if (issueIds.length) {
    const { data, error } = await supabase
      .schema("feedback")
      .from("issues")
      .select("id, body, context")
      .in("id", issueIds);
    if (error) throw error;
    for (const row of data ?? []) {
      fullById.set(row.id, { body: row.body, context: row.context ?? {} });
    }
  }

  const commentsByIssue = new Map<string, ExportComment[]>();
  if (issueIds.length) {
    const { data: comments, error } = await supabase
      .schema("feedback")
      .from("comments")
      .select("issue_id, author_id, body, is_system, created_at")
      .in("issue_id", issueIds)
      .order("created_at", { ascending: true });
    if (error) throw error;

    const authorIds = Array.from(
      new Set((comments ?? []).map((c) => c.author_id).filter(Boolean) as string[])
    );
    let profiles = new Map<string, Profile>();
    if (authorIds.length) {
      const { data: rows, error: pErr } = await supabase
        .schema("feedback")
        .from("profiles")
        .select("*")
        .in("id", authorIds);
      if (pErr) throw pErr;
      profiles = new Map((rows ?? []).map((p) => [p.id, p as Profile]));
    }

    for (const c of comments ?? []) {
      const arr = commentsByIssue.get(c.issue_id) ?? [];
      arr.push({
        body: c.body,
        is_system: c.is_system,
        created_at: c.created_at,
        author_name: c.author_id ? profiles.get(c.author_id)?.display_name ?? "Unknown" : "System",
      });
      commentsByIssue.set(c.issue_id, arr);
    }
  }

  const records: ExportIssue[] = issues.map((i) => {
    const full = fullById.get(i.id);
    const context = (full?.context ?? i.context ?? {}) as Record<string, unknown>;
    const pin = (context.pin as PinData | undefined) ?? undefined;
    return {
      ...i,
      context,
      body: full?.body ?? null,
      pin,
      comments: commentsByIssue.get(i.id) ?? [],
    };
  });

  // Fetch screenshots in parallel and assign stable relative paths.
  await Promise.all(
    records.map(async (r) => {
      if (!r.pin?.screenshot_url) return;
      const blob = await fetchBlob(r.pin.screenshot_url);
      if (!blob) return;
      r.screenshotBlob = blob;
      r.screenshotPath = `screenshots/${r.display_key}.${blobExt(blob)}`;
    })
  );

  return records;
};

const renderIssueMarkdown = (issue: ExportIssue): string => {
  const ctx = issue.context as IssueContext;
  const lines: string[] = [];

  lines.push(`## ${issue.display_key}: ${oneLine(issue.title)}`);
  lines.push("");
  lines.push(`- **Status:** ${issue.status.replace("_", " ")}`);
  lines.push(`- **Severity:** ${issue.severity}`);
  lines.push(`- **Author:** ${issue.author?.display_name ?? "Unknown"}`);
  lines.push(`- **Assignee:** ${issue.assignee?.display_name ?? "Unassigned"}`);
  lines.push(`- **Tags:** ${issue.tags.map((t) => t.name).join(", ") || "none"}`);
  lines.push(`- **Module:** ${issue.moduleKey ? MODULE_BY_KEY[issue.moduleKey]?.name ?? "Unassigned" : "Unassigned"}`);
  if (ctx.route) lines.push(`- **Route:** ${oneLine(ctx.route)}`);
  if (ctx.persona) lines.push(`- **Persona:** ${oneLine(ctx.persona)}`);
  if (ctx.viewport?.width) lines.push(`- **Viewport:** ${ctx.viewport.width}x${ctx.viewport.height ?? "?"}`);
  if (ctx.app_version) lines.push(`- **Build:** ${oneLine(ctx.app_version)}`);
  lines.push(`- **Created:** ${new Date(issue.created_at).toISOString()}`);
  lines.push(`- **Updated:** ${new Date(issue.updated_at).toISOString()}`);
  lines.push("");

  if (issue.body) {
    lines.push("### Description");
    lines.push(issue.body.trim());
    lines.push("");
  }

  if (issue.screenshotPath) {
    lines.push(`![Screenshot of ${issue.display_key}](${issue.screenshotPath})`);
    lines.push("");
  } else if (issue.pin?.screenshot_url) {
    lines.push(`Screenshot (could not embed): ${issue.pin.screenshot_url}`);
    lines.push("");
  }

  if (issue.comments.length) {
    lines.push(`### Conversation (${issue.comments.length})`);
    for (const c of issue.comments) {
      const tag = c.is_system ? " _(system)_" : "";
      lines.push(`- **${c.author_name}**${tag} · ${new Date(c.created_at).toISOString()}`);
      lines.push(`  ${oneLine(c.body)}`);
    }
    lines.push("");
  }

  lines.push("---");
  lines.push("");
  return lines.join("\n");
};

const renderMarkdown = (issues: ExportIssue[], project: Project | undefined): string => {
  const header = [
    `# ${project?.name ?? "Feedback"} - Issues Export`,
    "",
    `${issues.length} issue${issues.length === 1 ? "" : "s"}, exported ${new Date().toISOString()}.`,
    "",
    "Screenshots are in the `screenshots/` folder, referenced inline by each issue.",
    "",
    "---",
    "",
  ].join("\n");
  return header + issues.map(renderIssueMarkdown).join("\n");
};

const esc = (value: unknown): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// Browser-viewable report. References the shared screenshots/ files by relative
// path (not base64) so it stays small and works once the zip is unpacked.
const renderIssueHtml = (issue: ExportIssue): string => {
  const ctx = issue.context as IssueContext;
  const metaRows: [string, string][] = [
    ["Status", issue.status.replace("_", " ")],
    ["Severity", issue.severity],
    ["Author", issue.author?.display_name ?? "Unknown"],
    ["Assignee", issue.assignee?.display_name ?? "Unassigned"],
    ["Tags", issue.tags.map((t) => t.name).join(", ") || "none"],
    ["Module", issue.moduleKey ? MODULE_BY_KEY[issue.moduleKey]?.name ?? "Unassigned" : "Unassigned"],
    ["Route", ctx.route ?? "-"],
    ["Persona", ctx.persona ?? "-"],
    ["Viewport", ctx.viewport?.width ? `${ctx.viewport.width}x${ctx.viewport.height ?? "?"}` : "-"],
    ["Build", ctx.app_version ?? "-"],
    ["Created", new Date(issue.created_at).toLocaleString()],
    ["Updated", new Date(issue.updated_at).toLocaleString()],
  ];
  const meta = metaRows
    .map(
      ([k, v]) =>
        `<div class="meta-row"><span class="meta-key">${esc(k)}</span><span class="meta-val">${esc(v)}</span></div>`
    )
    .join("");

  const body = issue.body
    ? `<div class="section-label">Description</div><div class="body">${esc(issue.body)}</div>`
    : "";

  const screenshot = issue.screenshotPath
    ? `<div class="section-label">Screenshot</div><img class="shot" src="${esc(issue.screenshotPath)}" alt="Screenshot for ${esc(issue.display_key)}" />`
    : issue.pin?.screenshot_url
    ? `<div class="section-label">Screenshot</div><p class="muted">Image unavailable. Source: <a href="${esc(issue.pin.screenshot_url)}">${esc(issue.pin.screenshot_url)}</a></p>`
    : "";

  const comments = issue.comments.length
    ? `<div class="section-label">Conversation (${issue.comments.length})</div>` +
      issue.comments
        .map(
          (c) =>
            `<div class="comment${c.is_system ? " system" : ""}"><div class="comment-head">${esc(
              c.author_name
            )} · ${esc(new Date(c.created_at).toLocaleString())}${
              c.is_system ? " · system" : ""
            }</div><div class="comment-body">${esc(c.body)}</div></div>`
        )
        .join("")
    : `<div class="section-label">Conversation</div><p class="muted">No comments.</p>`;

  return `
  <article class="issue sev-${esc(issue.severity)}">
    <header class="issue-head">
      <span class="key">${esc(issue.display_key)}</span>
      <h2>${esc(issue.title)}</h2>
      <span class="pill pill-${esc(issue.status)}">${esc(issue.status.replace("_", " "))}</span>
      <span class="pill pill-sev-${esc(issue.severity)}">${esc(issue.severity)}</span>
    </header>
    <div class="meta">${meta}</div>
    ${body}
    ${screenshot}
    ${comments}
  </article>`;
};

const renderHtml = (issues: ExportIssue[], project: Project | undefined): string => {
  const title = `${project?.name ?? "Feedback"} - Issues Export`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #18181b; background: #fafafa; line-height: 1.5; }
  .wrap { max-width: 880px; margin: 0 auto; padding: 32px 24px 80px; }
  .doc-head { border-bottom: 2px solid #18181b; padding-bottom: 16px; margin-bottom: 28px; }
  .doc-head h1 { margin: 0 0 4px; font-size: 22px; }
  .doc-head .sub { color: #71717a; font-size: 13px; }
  .issue { background: #fff; border: 1px solid #e4e4e7; border-left: 4px solid #d4d4d8; border-radius: 12px; padding: 20px 22px; margin-bottom: 22px; }
  .issue.sev-high { border-left-color: #dc2626; }
  .issue.sev-medium { border-left-color: #d97706; }
  .issue.sev-low { border-left-color: #2563eb; }
  .issue-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
  .issue-head h2 { font-size: 16px; margin: 0; flex: 1 1 auto; }
  .key { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: #71717a; }
  .pill { font-size: 11px; padding: 2px 9px; border-radius: 999px; text-transform: capitalize; background: #f4f4f5; color: #3f3f46; border: 1px solid #e4e4e7; }
  .pill-open { background: #eff6ff; color: #1d4ed8; }
  .pill-in_review { background: #fefce8; color: #a16207; }
  .pill-for_approval { background: #f5f3ff; color: #6d28d9; }
  .pill-resolved { background: #f0fdf4; color: #15803d; }
  .pill-wont_fix { background: #f4f4f5; color: #71717a; }
  .pill-sev-high { background: #fef2f2; color: #b91c1c; }
  .pill-sev-medium { background: #fffbeb; color: #b45309; }
  .pill-sev-low { background: #eff6ff; color: #1d4ed8; }
  .meta { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 4px 18px; margin-bottom: 14px; }
  .meta-row { font-size: 12.5px; display: flex; gap: 8px; }
  .meta-key { color: #a1a1aa; min-width: 70px; }
  .meta-val { color: #3f3f46; }
  .section-label { text-transform: uppercase; letter-spacing: 0.04em; font-size: 11px; color: #a1a1aa; margin: 16px 0 6px; }
  .body { white-space: pre-wrap; font-size: 14px; }
  .shot { max-width: 100%; border: 1px solid #e4e4e7; border-radius: 8px; }
  .comment { border-left: 2px solid #e4e4e7; padding: 4px 0 4px 12px; margin: 8px 0; }
  .comment.system { opacity: 0.75; }
  .comment-head { font-size: 12px; color: #71717a; margin-bottom: 2px; }
  .comment-body { font-size: 13.5px; white-space: pre-wrap; }
  .muted { color: #a1a1aa; font-size: 13px; }
  a { color: #2563eb; word-break: break-all; }
  @media print { body { background: #fff; } .issue { break-inside: avoid; } }
</style>
</head>
<body>
  <div class="wrap">
    <div class="doc-head">
      <h1>${esc(title)}</h1>
      <div class="sub">${issues.length} issue${issues.length === 1 ? "" : "s"}, exported ${esc(new Date().toLocaleString())}</div>
    </div>
    ${issues.map(renderIssueHtml).join("\n")}
  </div>
</body>
</html>`;
};

// Build a self-contained .zip: issues.md (for an LLM) plus issues.html (for
// humans), both referencing a shared screenshots/ folder. Markdown stays cheap
// to read and images upload as real vision inputs.
export const buildIssuesExportZip = async (
  issues: IssueListItem[],
  project: Project | undefined
): Promise<Blob> => {
  const records = await gatherIssues(issues);

  const zip = new JSZip();
  zip.file("issues.md", renderMarkdown(records, project));
  zip.file("issues.html", renderHtml(records, project));
  for (const r of records) {
    if (r.screenshotBlob && r.screenshotPath) {
      zip.file(r.screenshotPath, r.screenshotBlob);
    }
  }
  return zip.generateAsync({ type: "blob" });
};

export const downloadBlob = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
