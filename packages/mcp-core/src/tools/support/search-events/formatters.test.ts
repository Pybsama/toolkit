import { describe, expect, it } from "vitest";

import { formatExecutedSearch, formatTimeSeriesResults } from "./formatters.js";

describe("formatExecutedSearch", () => {
  it("pads inline code values that start or end with backticks", () => {
    const result = formatExecutedSearch({
      dataset: "spans",
      query: "`release`",
      fields: ["tags[`weird`]", "`count()`", "count()`"],
      sort: "-count()",
    });

    expect(result).toContain("- Query: `` `release` ``");
    expect(result).toContain(
      "- Fields: ``tags[`weird`]``, `` `count()` ``, `` count()` ``",
    );
    expect(result).toContain("- Sort: `-count()`");
  });
});

describe("formatTimeSeriesResults", () => {
  const bucket = (
    timestamp: number,
    value: number,
    sampling: { confidence: string | null; sampleRate: number },
  ) => ({ timestamp, value, incomplete: false, sampleCount: 2, ...sampling });

  it("marks low-confidence buckets and a low-confidence peak", () => {
    const output = formatTimeSeriesResults({
      series: {
        timeSeries: [
          {
            yAxis: "p95(span.duration)",
            values: [
              bucket(0, 100, { confidence: "high", sampleRate: 0.5 }),
              bucket(3_600_000, 900, { confidence: "low", sampleRate: 0.01 }),
              // Null confidence on extrapolated data counts as low.
              bucket(7_200_000, 110, { confidence: null, sampleRate: 0.01 }),
              // Unsampled data is exact.
              bucket(10_800_000, 120, { confidence: null, sampleRate: 1 }),
            ],
            meta: { interval: 3_600_000 },
          },
        ],
        meta: {},
      },
      yAxis: "p95(span.duration)",
      interval: "1h",
      inputQuery: "p95 of checkout",
    });

    expect(output).toContain(
      "- **Peak**: 900 at 1970-01-01 01:00 (low confidence)",
    );
    expect(output).toContain("- **Low confidence**: 2 of 4 buckets");
    expect(output).toContain("| 1970-01-01 01:00 | 900 ‡ |");
    expect(output).toContain("| 1970-01-01 02:00 | 110 ‡ |");
    expect(output).toContain("| 1970-01-01 03:00 | 120 |");
    expect(output).toContain("‡ Low confidence:");
  });

  it("adds no confidence notes when every bucket has high confidence", () => {
    const output = formatTimeSeriesResults({
      series: {
        timeSeries: [
          {
            yAxis: "count()",
            values: [bucket(0, 100, { confidence: "high", sampleRate: 1 })],
            meta: { interval: 3_600_000 },
          },
        ],
        meta: {},
      },
      yAxis: "count()",
      interval: "1h",
      inputQuery: "count",
    });

    expect(output).not.toContain("low confidence");
    expect(output).not.toContain("Low confidence");
  });
});
