import { useMemo, useState } from "react";
import { Award, Gift, Plus, Trash2, Trophy } from "lucide-react";
import { DataTable, type DataColumn } from "@/components/DataTable";
import { MeterBar } from "@/components/MeterBar";
import { PageHeader } from "@/components/PageHeader";
import { ProtoLabel } from "@/components/ProtoLabel";
import { SearchInput } from "@/components/SearchInput";
import { SectionHeader } from "@/components/SectionHeader";
import { StatCard } from "@/components/StatCard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  addRewardLevel,
  fullName,
  removeRewardLevel,
  rewardLevels,
  setRewardLevel,
  setRewardPoints,
  siteById,
  teamPoints,
  updateDomain,
  useCurrentPerson,
  useDomain,
  visiblePeople,
  type Person,
  type RewardStanding,
} from "@/domain";
import { jobTitleLabel, useT } from "@/i18n";

const PAGE = 15;
type Row = { person: Person; standing: RewardStanding };

/**
 * Rewards, Modernized (Chat J; came out of the 2026-12-15 demo). An admin sets
 * the points a completed training earns and the reward levels; a manager sees
 * the same page without the setup, for their own people. Points are worked
 * out from the completion records for the calendar year (`rewardStanding`),
 * so a change here shows at once on everyone's My training. What a level pays
 * out is an HR and payroll decision: the setup carries "Needs a decision".
 */
export const RewardsModern = () => {
  const state = useDomain();
  const viewer = useCurrentPerson();
  const { t, lang } = useT();
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const admin = viewer.role === "admin";
  const settings = state.settings.rewards;
  const levels = rewardLevels(settings);
  const year = new Date().getFullYear();
  const number = (n: number) => n.toLocaleString(lang === "es" ? "es-US" : "en-US");

  const all = useMemo(() => teamPoints(state, visiblePeople(state, viewer).filter((p) => p.id !== viewer.id)), [state, viewer]);
  const filtered = all.filter(({ person }) => !query.trim() || `${fullName(person)} ${siteById(state, person.siteId)?.name ?? ""}`.toLowerCase().includes(query.trim().toLowerCase()));
  const shown = showAll ? filtered : filtered.slice(0, PAGE);

  const columns: DataColumn<Row>[] = [
    {
      key: "person",
      header: t("rw.team.person"),
      stackLabel: null,
      cell: ({ person }) => (
        <span className="block min-w-0">
          <span className="block font-medium text-foreground">{fullName(person)}</span>
          <span className="block text-xs text-muted-foreground">{jobTitleLabel(person.jobTitle, lang)}</span>
        </span>
      ),
    },
    { key: "site", header: t("rw.team.site"), hideBelow: "lg", cell: ({ person }) => siteById(state, person.siteId)?.name ?? "" },
    { key: "points", header: t("rw.team.points"), align: "right", cell: ({ standing }) => <span className="font-medium tabular-nums text-foreground">{number(standing.points)}</span> },
    {
      key: "earned",
      header: t("rw.team.earned"),
      cell: ({ standing }) =>
        standing.earned.length ? (
          <span className="inline-flex items-center gap-1.5 text-foreground">
            <Award className="h-4 w-4 shrink-0 text-gold" aria-hidden />
            {standing.earned[standing.earned.length - 1].name[lang]}
            {standing.earned.length > 1 && <span className="text-xs text-muted-foreground">+{standing.earned.length - 1}</span>}
          </span>
        ) : (
          <span className="text-muted-foreground">{t("rw.team.none")}</span>
        ),
    },
    {
      key: "next",
      header: t("rw.team.next"),
      cell: ({ standing }) =>
        standing.next ? (
          <span className="block min-w-[9rem]">
            <span className="block text-xs text-muted-foreground">{t("rw.card.toNext", { n: number(standing.toNext), reward: standing.next.name[lang] })}</span>
            <MeterBar value={standing.progress} tone="gold" label={t("rw.card.progress", { reward: standing.next.name[lang], percent: standing.progress })} className="mt-1" />
          </span>
        ) : (
          <span className="text-muted-foreground">{levels.length ? t("rw.team.top") : ""}</span>
        ),
    },
  ];

  const numberField = (label: string, field: "pointsPerTraining" | "firstTimeBonus" | "earlyBonus") => (
    <label className="flex items-center justify-between gap-3 py-2">
      <span className="text-sm text-foreground">{label}</span>
      <Input
        type="number"
        min={0}
        inputMode="numeric"
        value={settings[field]}
        onChange={(e) => updateDomain((s) => setRewardPoints(s, field, Number(e.target.value)))}
        className="w-20 text-right tabular-nums"
        data-testid={`rw-${field}`}
      />
    </label>
  );

  const team = (
    <section data-testid="rw-team">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <SectionHeader className="mb-0">{t(admin ? "rw.team.title.admin" : "rw.team.title.manager")}</SectionHeader>
        <SearchInput value={query} onChange={setQuery} placeholder={t("rw.team.search")} ariaLabel={t("rw.team.search")} containerClassName="sm:w-72" />
      </div>
      <DataTable
        columns={columns}
        rows={shown}
        getRowKey={(r) => r.person.id}
        mobile="stack"
        minWidth="min-w-[640px]"
        ariaLabel={t(admin ? "rw.team.title.admin" : "rw.team.title.manager")}
        empty={t("rw.team.empty")}
        footer={
          filtered.length > PAGE ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-sm text-muted-foreground">
              <span>{t("au.showing", { shown: shown.length, total: filtered.length })}</span>
              <Button variant="outline" size="sm" onClick={() => setShowAll((v) => !v)} data-testid="rw-show-all">
                {showAll ? t("au.showFewer") : t("au.showAll", { n: filtered.length })}
              </Button>
            </div>
          ) : undefined
        }
      />
    </section>
  );

  return (
    <div data-testid="rw-page">
      <PageHeader title={t("nav.rewards")} subtitle={t("rw.subtitle", { year })} />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label={t("rw.stat.points")} value={number(all.reduce((n, r) => n + r.standing.points, 0))} icon={<Trophy className="h-4 w-4" aria-hidden />} />
        <StatCard label={t("rw.stat.earned")} value={number(all.reduce((n, r) => n + r.standing.earned.length, 0))} icon={<Award className="h-4 w-4" aria-hidden />} delay={60} />
        <StatCard label={t("rw.stat.people")} value={number(all.filter((r) => r.standing.points > 0).length)} icon={<Gift className="h-4 w-4" aria-hidden />} delay={120} />
      </div>

      {admin ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2" data-testid="rw-setup">
            <Card className="p-5">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <SectionHeader className="mb-0">{t("rw.points.title")}</SectionHeader>
                <ProtoLabel kind="decision" />
              </div>
              <div className="divide-y divide-border">
                {numberField(t("rw.points.perTraining"), "pointsPerTraining")}
                {numberField(t("rw.points.firstTime"), "firstTimeBonus")}
                {numberField(t("rw.points.early", { n: settings.earlyDays }), "earlyBonus")}
              </div>
            </Card>

            <Card className="p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <SectionHeader className="mb-0">{t("rw.levels.title")}</SectionHeader>
                <ProtoLabel kind="decision" />
              </div>
              <ol className="space-y-2" data-testid="rw-levels">
                {settings.levels.map((level, i) => (
                  <li key={level.id} className="flex items-center gap-2" data-testid="rw-level">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold">
                      <Gift className="h-4 w-4" aria-hidden />
                    </span>
                    <Input
                      value={level.name[lang]}
                      onChange={(e) => updateDomain((s) => setRewardLevel(s, level.id, { name: e.target.value }))}
                      placeholder={t("rw.levels.placeholder")}
                      aria-label={t("rw.levels.name.for", { n: i + 1 })}
                      className="min-w-0 flex-1"
                    />
                    <Input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={level.points}
                      onChange={(e) => updateDomain((s) => setRewardLevel(s, level.id, { points: Number(e.target.value) }))}
                      aria-label={t("rw.levels.points.for", { n: i + 1 })}
                      className="w-20 shrink-0 text-right tabular-nums"
                      data-testid="rw-level-points"
                    />
                    <button
                      type="button"
                      onClick={() => updateDomain((s) => removeRewardLevel(s, level.id))}
                      aria-label={t("rw.levels.remove", { n: i + 1 })}
                      data-testid="rw-level-remove"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ol>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => updateDomain((s) => addRewardLevel(s))} data-testid="rw-level-add">
                <Plus aria-hidden />
                {t("rw.levels.add")}
              </Button>
            </Card>
          </div>
          {team}
        </div>
      ) : (
        <>
          {levels.length > 0 && (
            <Card className="mb-4 p-5" data-testid="rw-levels-readonly">
              <SectionHeader>{t("rw.levels.title")}</SectionHeader>
              <ul className="flex flex-wrap gap-2">
                {levels.map((level) => (
                  <li key={level.id} className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm">
                    <Gift className="h-4 w-4 text-gold" aria-hidden />
                    <span className="font-medium text-foreground">{level.name[lang]}</span>
                    <span className="tabular-nums text-muted-foreground">{t("rw.pts", { n: number(level.points) })}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {team}
        </>
      )}
    </div>
  );
};
