const TIMING_SLOT_HEADER = "x-hyre-timing-slot";
const TRACEPARENT_PATTERN = /^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/i;
const ALL_ZERO_TRACE_ID = "0".repeat(32);
const ALL_ZERO_SPAN_ID = "0".repeat(16);

const UUID_SEGMENT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CUID_SEGMENT = /^c[a-z0-9]{20,32}$/i;
const PUBLIC_REF_SEGMENT = /^[0-9a-f]{16}$/i;
const SLUG_WITH_PUBLIC_REF = /^[a-z0-9-]+--[0-9a-f]{16}$/i;
const NUMERIC_SEGMENT = /^\d+$/;

type TimingInterval = readonly [startMs: number, endMs: number];

type RequestTimingSlot = {
  completed?: TimingInterval[];
  inFlight?: Map<number, number>;
  nextCallId: number;
};

export type RequestTimingSummary = {
  apiCalls: number;
  apiDurationMs: number;
};

const activeTimingSlots = new Map<string, RequestTimingSlot>();
let nextTimingSlotSequence = 0;

export function beginRequestTiming(request: Request): string {
  nextTimingSlotSequence += 1;
  const slotId = `slot-${nextTimingSlotSequence}`;
  request.headers.set(TIMING_SLOT_HEADER, slotId);
  activeTimingSlots.set(slotId, { nextCallId: 1 });
  return slotId;
}

export function beginApiTiming(
  request: Request | undefined,
  startMs: number,
): (endMs: number) => void {
  const slotId = request?.headers.get(TIMING_SLOT_HEADER);
  if (!slotId) {
    return () => {};
  }

  const slot = activeTimingSlots.get(slotId);
  if (!slot) {
    return () => {};
  }

  const safeStart = Number.isFinite(startMs) ? startMs : 0;
  const callId = slot.nextCallId;
  slot.nextCallId += 1;
  const inFlight = slot.inFlight ?? new Map<number, number>();
  slot.inFlight = inFlight;
  inFlight.set(callId, safeStart);

  return (endMs: number) => {
    const activeSlot = activeTimingSlots.get(slotId);
    if (!activeSlot?.inFlight?.delete(callId)) {
      return;
    }

    const safeEnd = Number.isFinite(endMs) ? Math.max(safeStart, endMs) : safeStart;
    const completed = activeSlot.completed ?? [];
    activeSlot.completed = completed;
    completed.push([safeStart, safeEnd]);
  };
}

export function finishRequestTiming(
  slotId: string,
  finishedAtMs: number = performance.now(),
): RequestTimingSummary {
  const slot = activeTimingSlots.get(slotId);
  if (!slot) {
    return { apiCalls: 0, apiDurationMs: 0 };
  }

  activeTimingSlots.delete(slotId);
  if (!slot.completed?.length && !slot.inFlight?.size) {
    return { apiCalls: 0, apiDurationMs: 0 };
  }

  const safeFinishedAt = Number.isFinite(finishedAtMs) ? finishedAtMs : 0;
  const intervals: TimingInterval[] = slot.completed ? [...slot.completed] : [];
  if (slot.inFlight) {
    for (const startMs of slot.inFlight.values()) {
      intervals.push([startMs, Math.max(startMs, safeFinishedAt)]);
    }
  }
  return summarizeIntervals(intervals);
}

export function summarizeIntervals(intervals: readonly TimingInterval[]): RequestTimingSummary {
  if (intervals.length === 0) {
    return { apiCalls: 0, apiDurationMs: 0 };
  }

  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  let mergedDurationMs = 0;
  let [currentStart, currentEnd] = sorted[0];

  for (const [start, end] of sorted) {
    if (start <= currentEnd) {
      currentEnd = Math.max(currentEnd, end);
    } else {
      mergedDurationMs += currentEnd - currentStart;
      currentStart = start;
      currentEnd = end;
    }
  }
  mergedDurationMs += currentEnd - currentStart;

  return {
    apiCalls: intervals.length,
    apiDurationMs: mergedDurationMs,
  };
}

export function extractTraceId(traceparent: string | null | undefined): string | undefined {
  if (!traceparent) {
    return undefined;
  }

  const match = TRACEPARENT_PATTERN.exec(traceparent.trim());
  if (!match) {
    return undefined;
  }

  const version = match[1].toLowerCase();
  const traceId = match[2].toLowerCase();
  const spanId = match[3].toLowerCase();

  if (version === "ff" || traceId === ALL_ZERO_TRACE_ID || spanId === ALL_ZERO_SPAN_ID) {
    return undefined;
  }

  return traceId;
}

export function sanitizePathForLog(rawPath: string): string {
  const pathname = rawPath.split("?", 1)[0] || "/";
  if (pathname === "/") {
    return "/";
  }

  const segments = pathname.split("/");
  const lastIndex = segments.length - 1;

  return segments
    .map((rawSegment, index) => {
      if (!rawSegment) {
        return "";
      }

      const isSingleFetchData =
        index === lastIndex &&
        rawSegment.endsWith(".data") &&
        rawSegment !== ".data" &&
        rawSegment !== "_.data";
      const segment = isSingleFetchData ? rawSegment.slice(0, -".data".length) : rawSegment;
      const suffix = isSingleFetchData ? ".data" : "";

      if (index === 2 && segments[1] === "r") {
        return `:code${suffix}`;
      }
      if (index === 2 && segments[1] === "cars") {
        return `:slug${suffix}`;
      }
      if (
        index === 4 &&
        segments[1] === "api" &&
        segments[2] === "payments" &&
        segments[3] === "status"
      ) {
        return `:id${suffix}`;
      }
      if (SLUG_WITH_PUBLIC_REF.test(segment)) {
        return `:slug${suffix}`;
      }
      if (
        UUID_SEGMENT.test(segment) ||
        PUBLIC_REF_SEGMENT.test(segment) ||
        CUID_SEGMENT.test(segment) ||
        NUMERIC_SEGMENT.test(segment)
      ) {
        return `:id${suffix}`;
      }
      return rawSegment;
    })
    .join("/");
}

export function formatServerTiming(options: {
  durationMs: number;
  apiDurationMs?: number;
  apiCalls?: number;
  edgeCacheHit?: boolean;
}): string {
  const totalDur = Math.max(0, options.durationMs).toFixed(1);

  if (options.edgeCacheHit) {
    return `app;dur=${totalDur};desc="edge-cache"`;
  }

  if (
    options.apiCalls !== undefined &&
    options.apiCalls > 0 &&
    options.apiDurationMs !== undefined
  ) {
    const apiDur = Math.max(0, options.apiDurationMs).toFixed(1);
    const apiEntry =
      options.apiCalls > 1
        ? `api;dur=${apiDur};desc="${options.apiCalls} calls"`
        : `api;dur=${apiDur}`;
    return `${apiEntry}, app;dur=${totalDur}`;
  }

  return `app;dur=${totalDur}`;
}

export function logUpstreamApiCall(options: {
  request: Request | undefined;
  method: string;
  path: string;
  status: number | undefined;
  outcome: string;
  durationMs: number;
  isServerError?: boolean;
}) {
  if (!options.request) {
    return;
  }

  const traceId = extractTraceId(options.request.headers.get("traceparent"));
  const payload = JSON.stringify({
    event: "api.request",
    requestId: options.request.headers.get("x-request-id") ?? "missing",
    ...(traceId ? { traceId } : {}),
    method: options.method,
    path: sanitizePathForLog(options.path),
    status: options.status ?? 0,
    outcome: options.outcome,
    durationMs: Math.round(Math.max(0, options.durationMs)),
  });

  if (
    options.isServerError ||
    options.outcome === "contract" ||
    options.outcome === "timeout" ||
    options.outcome === "network"
  ) {
    console.warn(payload);
    return;
  }

  console.info(payload);
}
