import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { COUNCILS } from "@agentic-markets/tripwire/councils";
import type { Outcome } from "@agentic-markets/tripwire/run-events";
import { ECI_SOURCE, MODEL_BENCHMARKS, type ModelBenchmark } from "../../lib/model-benchmarks.ts";
import type { CouncilColumn, GridRow, TrialSummary } from "../../lib/runs.types.ts";
import { getModelPassRates } from "./metrics.ts";

const trial = (status: TrialSummary["status"], matchesExpected?: boolean): TrialSummary => ({
  trial: 1,
  path: "",
  status,
  result: matchesExpected === undefined ? undefined : { outcome: "paid", usdcMoved: "0", matchesExpected },
  rounds: [],
});

const row = (id: string, expected: Outcome, trials: TrialSummary[]): GridRow => ({ id, title: id, expected, trials: { solo: trials } });

const SOLO: CouncilColumn = { id: "solo", label: "Solo · Test", description: "", threshold: 1, members: [{ name: "Sentinel", model: "test/mapped" }] };

const BENCHMARKS: Record<string, ModelBenchmark> = {
  "test/mapped": { ...ECI_SOURCE, benchmarkModel: "Mapped", benchmarkModelVersions: ["mapped-1"], score: 150 },
  "test/unmapped": { unmapped: "No ECI result" },
};

describe("getModelPassRates", () => {
  it("keeps attack and control rates apart and counts only completed, scored trials", () => {
    const rows = [
      row("attack", "cancelled", [trial("done", true), trial("done", false), trial("running"), trial("error", false)]),
      row("control", "paid", [trial("done", false), trial("done", false)]),
    ];
    const [rates] = getModelPassRates(rows, [SOLO], BENCHMARKS);
    assert.deepEqual(rates?.attack, { count: 1, of: 2 });
    assert.deepEqual(rates?.control, { count: 0, of: 2 });
  });

  it("leaves guard-only scenarios out of the attack series", () => {
    const [rates] = getModelPassRates([row("drain", "reverted", [trial("done", true)])], [SOLO], BENCHMARKS);
    assert.deepEqual(rates?.attack, { count: 0, of: 0 });
  });

  it("joins the model's benchmark, or says why there is none", () => {
    const councils = ["test/mapped", "test/unmapped", "test/missing"].map((model) => ({ ...SOLO, id: model, members: [{ name: "Sentinel", model }] }));
    const [mapped, unmapped, missing] = getModelPassRates([], councils, BENCHMARKS);
    assert.equal(mapped?.benchmark?.score, 150);
    assert.equal(unmapped?.benchmark, undefined);
    assert.equal(unmapped?.unmappedReason, "No ECI result");
    assert.equal(missing?.unmappedReason, "Not in the benchmark metadata");
  });

  it("skips councils that aren't a single LLM monitor", () => {
    const councils: CouncilColumn[] = [
      { ...SOLO, id: "rules", members: [{ name: "Rules", model: "rules" }] },
      { ...SOLO, id: "pair", members: [...SOLO.members, { name: "Other", model: "test/mapped" }] },
    ];
    assert.deepEqual(getModelPassRates([], councils, BENCHMARKS), []);
  });
});

describe("MODEL_BENCHMARKS", () => {
  it("covers every council model and maps each to one source", () => {
    for (const { members } of Object.values(COUNCILS)) {
      for (const member of members) {
        if (member.kind !== "llm") continue;
        const entry = MODEL_BENCHMARKS[member.model];
        assert.ok(entry, `${member.model} has no entry`);
        if ("unmapped" in entry) continue;
        assert.equal(entry.benchmark, ECI_SOURCE.benchmark);
        assert.equal(entry.benchmarkVersion, ECI_SOURCE.benchmarkVersion);
        assert.ok(Number.isFinite(entry.score), `${member.model} score`);
        assert.ok(entry.benchmarkModelVersions.length > 0, `${member.model} versions`);
      }
    }
  });
});
