/**
 * Small tabular exporter for the Reports & Activity screen (WI-18). No export
 * writer existed before this (only the feedback zip helper). Serializes a
 * headers + rows table to CSV or to an Excel-openable file, and triggers a
 * download. Prototype-scale: everything is built in memory.
 */

/** RFC-4180-ish CSV cell: quote when it contains a comma, quote, or newline. */
const csvCell = (value: string | number): string => {
  const s = String(value ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const toCsv = (
  headers: string[],
  rows: (string | number)[][]
): string =>
  [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");

const escapeHtml = (value: string | number): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/** An Excel-openable HTML table (opens in Excel/Sheets). Prototype approach - a
 * real .xlsx writer is out of scope; this keeps the "download as Excel" path
 * honest without a library. */
const toExcelHtml = (headers: string[], rows: (string | number)[][]): string => {
  const head = `<tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr>`;
  const body = rows
    .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`)
    .join("");
  return `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body><table>${head}${body}</table></body></html>`;
};

const triggerDownload = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

export const downloadCsv = (
  filename: string,
  headers: string[],
  rows: (string | number)[][]
): void => {
  // Prepend a UTF-8 BOM so Excel reads accented text correctly on open.
  const blob = new Blob(["﻿" + toCsv(headers, rows)], {
    type: "text/csv;charset=utf-8",
  });
  triggerDownload(blob, filename.endsWith(".csv") ? filename : `${filename}.csv`);
};

export const downloadExcel = (
  filename: string,
  headers: string[],
  rows: (string | number)[][]
): void => {
  const blob = new Blob([toExcelHtml(headers, rows)], {
    type: "application/vnd.ms-excel",
  });
  triggerDownload(blob, filename.endsWith(".xls") ? filename : `${filename}.xls`);
};
