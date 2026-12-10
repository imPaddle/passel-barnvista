#!/usr/bin/env node
/**
 * Render a sprint-plan (or status) Markdown file to a self-contained, styled HTML
 * document in the the project house style.
 *
 * Usage:
 *   node .claude/skills/sprint-plan/render-html.mjs docs/sprints/<date>/sprint-plan-<date>.md
 *   node .claude/skills/sprint-plan/render-html.mjs <in.md> [out.html]
 *
 * The HTML is a render, never a second source of truth: always edit the Markdown
 * and re-run this, so the two cannot drift. Output is single-file with an inline
 * <style> and no external assets, so it opens straight from the repo.
 *
 * Uses `marked`, already a project dependency.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { marked } from "marked";

const [, , inPath, outPathArg] = process.argv;
if (!inPath) {
  console.error("usage: render-html.mjs <in.md> [out.html]");
  process.exit(1);
}
const outPath = outPathArg ?? inPath.replace(/\.md$/, ".html");

const md = readFileSync(inPath, "utf8");

// Title: the first H1, minus the leading "# ".
const h1 = md.match(/^#\s+(.+)$/m);
const title = h1 ? h1[1].trim() : basename(inPath, ".md");

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

marked.setOptions({ gfm: true, breaks: false, mangle: false, headerIds: true });
let body = marked.parse(md);

// Build-status checklists. Legend: [ ] planned, [~] in progress, [x] shipped,
// [-] deferred. GFM only understands [ ] and [x] and turns those into disabled
// <input type="checkbox">; the project's [~] and [-] states are non-standard and
// reach us as literal text. Normalize all four to one tagged shape so CSS can
// show a box glyph and colour the state. Order matters: match the checked input
// before the unchecked one, since "checked" also contains the unchecked pattern.
body = body
  .replace(
    /<li><input checked(?:="")? disabled(?:="")? type="checkbox">\s*/g,
    '<li class="task done"><span class="box">&#9745;</span> '
  )
  .replace(
    /<li><input disabled(?:="")? type="checkbox">\s*/g,
    '<li class="task todo"><span class="box">&#9744;</span> '
  )
  .replace(/<li>\[~\]\s*/g, '<li class="task wip"><span class="box">&#9636;</span> ')
  .replace(/<li>\[-\]\s*/g, '<li class="task defer"><span class="box">&#9744;</span> ');

// Let wide tables scroll instead of forcing the page to scroll sideways.
body = body.replace(/<table>/g, '<div class="twrap"><table>').replace(/<\/table>/g, "</table></div>");

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
  :root {
    --brand: #1A5C2E;
    --brand-soft: #1A5C2E14;
    --ink: #1c2621;
    --muted: #5c6b62;
    --line: #e2e8e3;
    --bg: #fbfcfb;
    --card: #ffffff;
    --warn: #9a6a00;
    --stop: #b4231f;
    --go: #4a7c3f;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: var(--bg);
    color: var(--ink);
    font: 16px/1.65 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  }
  .wrap { max-width: 900px; margin: 0 auto; padding: 48px 24px 96px; }

  h1 {
    font-size: 28px; line-height: 1.2; margin: 0 0 18px;
    letter-spacing: -0.01em; padding-bottom: 18px;
    border-bottom: 3px solid var(--brand);
  }
  h2 {
    font-size: 15px; text-transform: uppercase; letter-spacing: 0.06em;
    color: var(--brand); margin: 44px 0 14px; padding-bottom: 6px;
    border-bottom: 1px solid var(--line);
  }
  h3 {
    font-size: 18px; margin: 34px 0 10px; letter-spacing: -0.005em;
    padding-left: 11px; border-left: 3px solid var(--brand);
  }
  h4 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); margin: 22px 0 8px; }
  p { margin: 0 0 14px; }
  ul, ol { margin: 0 0 14px; padding-left: 24px; }
  li { margin: 0 0 8px; }
  li > ul, li > ol { margin-top: 8px; }
  a { color: var(--brand); text-decoration-thickness: 1px; text-underline-offset: 2px; }
  strong { font-weight: 650; }
  hr { border: none; border-top: 1px solid var(--line); margin: 40px 0; }

  code {
    font: 13px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace;
    background: #eef2ef; padding: 1.5px 5px; border-radius: 4px;
    overflow-wrap: break-word;
  }
  pre {
    background: var(--card); border: 1px solid var(--line); border-radius: 8px;
    padding: 14px 16px; overflow-x: auto; margin: 0 0 16px;
  }
  pre code { background: none; padding: 0; }

  blockquote {
    margin: 0 0 16px; padding: 12px 16px;
    background: var(--brand-soft); border: 1px solid var(--line);
    border-left: 3px solid var(--brand); border-radius: 8px;
    color: var(--muted); font-size: 15px;
  }
  blockquote p:last-child { margin-bottom: 0; }

  .twrap { overflow-x: auto; margin: 4px 0 20px; }
  table { width: 100%; border-collapse: collapse; font-size: 14.5px; }
  th, td { text-align: left; padding: 9px 12px; border-bottom: 1px solid var(--line); vertical-align: top; }
  th { font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); white-space: nowrap; }
  tr:last-child td { border-bottom: none; }

  /* Build-status checklists */
  li.task { list-style: none; margin-left: -20px; }
  li.task .box { display: inline-block; width: 1.1em; margin-right: 4px; }
  li.task.done { color: var(--go); }
  li.task.done .box { color: var(--go); }
  li.task.wip .box { color: var(--warn); }
  li.task.defer { color: var(--muted); }
  li.task.defer .box { color: var(--muted); }

  @media print {
    body { background: #fff; font-size: 11pt; }
    .wrap { max-width: none; padding: 0 12px; }
    h2, h3 { break-after: avoid; }
    table, pre, blockquote, ul, ol { break-inside: avoid; }
    a { color: inherit; text-decoration: none; }
    .twrap { overflow: visible; }
  }
</style>
</head>
<body>
<div class="wrap">
${body}
</div>
</body>
</html>
`;

writeFileSync(outPath, html);
console.log(`rendered ${inPath} -> ${outPath}`);
