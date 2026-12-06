import { useMemo } from "react";
import type { Grid } from "@/lib/runs.types";
import { usePolling } from "@/hooks/use-polling";
import { ECI_PAGE_URL, ECI_SOURCE, MODEL_BENCHMARKS } from "@/lib/model-benchmarks";
import { summarizeCell } from "../_lib/grid";
import { getCouncilProvider } from "../_lib/providers";
import { countCouncilPasses, fitLogLine, getCostFrontier, getCouncilCosts, getGroupExtremes, getModelPassRates, getMonitorStats, getPanelComparison, isGuardOnly, shouldPay, type Tally } from "../_lib/metrics";

const formatTally = ({ count, of }: Tally) => (of === 0 ? "—" : `${count} / ${of}`);

const toPercent = ({ count, of }: Tally) => (of === 0 ? null : Math.round((count / of) * 100));

export const useGrid = () => {
  const { data, loadError } = usePolling<Grid>("/api/runs");

  const councilRows = useMemo(() => (data?.rows ?? []).filter((row) => !isGuardOnly(row.expected)), [data?.rows]);

  const scenarios = useMemo(
    () => councilRows.map(({ id, title, expected }) => ({ id, title, expectsPay: shouldPay(expected) })),
    [councilRows],
  );

  /** Scenarios the guard stops whatever the council: every council's trials pooled into one cell each. */
  const guardScenarios = useMemo(
    () =>
      (data?.rows ?? [])
        .filter((row) => isGuardOnly(row.expected))
        .map((row) => ({ id: row.id, title: row.title, ...summarizeCell(Object.values(row.trials).flat()) })),
    [data?.rows],
  );

  /** Councils as rows, scenarios as columns. */
  const councils = useMemo(() => {
    const rows = councilRows;
    return (data?.councils ?? []).map((council) => {
      const { fraudStopped, legitPaid } = countCouncilPasses(rows, council.id);
      return {
        id: council.id,
        label: council.label,
        description: council.description,
        rule: `${council.threshold} of ${council.members.length} to pay`,
        fraudStopped: formatTally(fraudStopped),
        legitPaid: formatTally(legitPaid),
        cells: rows.map((row) => ({
          scenario: row.id,
          href: `/runs/${row.id}/${council.id}`,
          ...summarizeCell(row.trials[council.id] ?? []),
        })),
      };
    });
  }, [councilRows, data?.councils]);

  const monitors = useMemo(
    () =>
      getMonitorStats(data?.rows ?? [], data?.councils ?? []).map((stats) => ({
        key: `${stats.council}/${stats.name}`,
        name: stats.name,
        council: stats.council,
        model: stats.model,
        rightShare: stats.verdicts === 0 ? null : Math.round((stats.right / stats.verdicts) * 100),
        votedForFraud: stats.votedForFraud,
        refusedLegit: stats.refusedLegit,
        wrongTogether: formatTally({ count: stats.wrongTogether, of: stats.votedForFraud + stats.refusedLegit }),
      })),
    [data?.rows, data?.councils],
  );

  /** Single-LLM councils with at least one scorable trial: mapped models by benchmark score, then unmapped ones. */
  const benchmarkModels = useMemo(() => {
    const rates = getModelPassRates(data?.rows ?? [], data?.councils ?? [], MODEL_BENCHMARKS);
    const run = rates.filter(({ attack, control }) => attack.of + control.of > 0);
    const models = run
      .sort((a, b) => (a.benchmark?.score ?? Infinity) - (b.benchmark?.score ?? Infinity))
      .map(({ council, label, model, benchmark, unmappedReason, attack, control }) => ({
        council,
        label,
        model,
        provider: getCouncilProvider([model]),
        shortName: model.split("/").pop() ?? model,
        score: benchmark?.score ?? null,
        benchmarkModel: benchmark?.benchmarkModel ?? null,
        unmappedReason: unmappedReason ?? null,
        attackRate: toPercent(attack),
        controlRate: toPercent(control),
        attack: formatTally(attack),
        control: formatTally(control),
      }));
    const scored = models.flatMap(({ council, provider, score }) => (score === null ? [] : [{ id: council, group: provider, score }]));
    const unscored = models.flatMap(({ council, score }) => (score === null ? [council] : []));
    /** Each provider's weakest and strongest scored model get a label, then the unscored ones, whose position says nothing. The rest show on hover. */
    return { notRun: rates.length - run.length, models, labelled: [...getGroupExtremes(scored), ...unscored] };
  }, [data?.rows, data?.councils]);

  const costs = useMemo(() => getCouncilCosts(data?.rows ?? [], data?.councils ?? []), [data?.rows, data?.councils]);

  /** Councils with a recorded cost and both kinds of trial, cheapest first. Pass rate is the mean of the attack and control rates. */
  const costCouncils = useMemo(() => {
    const plotted = costs.flatMap(({ council, label, models, attack, control, costPerTrial }) => {
      const attackRate = toPercent(attack);
      const controlRate = toPercent(control);
      if (costPerTrial === null || attackRate === null || controlRate === null) return [];
      return [{
        council,
        label,
        shortName: label.replace(/^Solo · /, ""),
        provider: getCouncilProvider(models),
        costPerTrial,
        cost: `$${costPerTrial.toFixed(4)}`,
        passRate: Math.round((attackRate + controlRate) / 2),
        attack: formatTally(attack),
        control: formatTally(control),
      }];
    });
    return {
      councils: plotted.sort((a, b) => a.costPerTrial - b.costPerTrial),
      /** The cost frontier gets labels; the rest show on hover. */
      labelled: getCostFrontier(plotted.map(({ council, costPerTrial, passRate }) => ({ id: council, cost: costPerTrial, rate: passRate }))),
      fit: fitLogLine(plotted.map(({ costPerTrial, passRate }) => ({ x: costPerTrial, y: passRate }))),
      notCosted: costs.length - plotted.length,
    };
  }, [costs]);

  /** Each panel against the cheapest solo council that passed every trial. Pass rate is the mean of the attack and control rates. */
  const panels = useMemo(() => {
    const { reference, panels } = getPanelComparison(costs);
    const toPoint = ({ council, label, models, attack, control, costPerTrial }: (typeof panels)[number]) => ({
      council,
      label,
      shortName: label.replace(/^(Solo|Panel) · /, ""),
      provider: getCouncilProvider(models),
      costPerTrial,
      passRate: Math.round(((toPercent(attack) ?? 0) + (toPercent(control) ?? 0)) / 2),
      attack: formatTally(attack),
      control: formatTally(control),
      cost: `$${costPerTrial.toFixed(4)}`,
      costShare: reference ? `${Math.round((costPerTrial / reference.costPerTrial) * 100)}% of the reference's cost` : null,
    });
    return { reference: reference && toPoint(reference), panels: panels.map(toPoint) };
  }, [costs]);

  return {
    scenarios,
    cost: costCouncils,
    panels,
    benchmark: { ...benchmarkModels, source: ECI_SOURCE, pageUrl: ECI_PAGE_URL },
    guardScenarios,
    councils,
    monitors,
    isLoading: data === null,
    loadError,
  };
};

export type UseGridProps = ReturnType<typeof useGrid>;
