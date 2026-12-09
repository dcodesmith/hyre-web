import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useFetcher } from "react-router";

import type { SearchFlight, TripDurationResponse } from "~/api/flights/schema";
import { isCompleteFlightNumber, normalizeFlightNumber } from "~/booking/airport-pickup";

interface SearchFlightLoaderData {
  readonly flight: SearchFlight | null;
  readonly warning: string | null;
  readonly error: string | null;
}

interface TripDurationLoaderData {
  readonly duration: TripDurationResponse | null;
  readonly error: string | null;
}

/**
 * Same-origin airport-pickup flight lookup and trip-duration estimate.
 *
 * Fetcher completion and URL-driven lookup are external synchronization,
 * so they live here instead of in the booking card or search form.
 */
export function useAirportPickup({
  onFlightFound,
  flightNumber,
  date,
  destination,
}: {
  readonly onFlightFound?: (flight: SearchFlight) => void;
  readonly flightNumber?: string | null;
  readonly date?: string | null;
  readonly destination?: string | null;
} = {}) {
  const flightFetcher = useFetcher<SearchFlightLoaderData>();
  const durationFetcher = useFetcher<TripDurationLoaderData>();
  const lastAppliedFlightIdRef = useRef<string | null>(null);
  const lastRequestedKeyRef = useRef<string | null>(null);
  const lastResolvedKeyRef = useRef<string | null>(null);
  const lastUrlKeyRef = useRef<string | null>(null);
  const lastDestinationRef = useRef<string | null>(null);
  const [validatedKey, setValidatedKey] = useState<string | null>(null);
  const [resolvedDestination, setResolvedDestination] = useState<string | null>(null);

  const notifyFlightFound = useEffectEvent((flight: SearchFlight) => {
    onFlightFound?.(flight);
  });

  const loadFlight = useEffectEvent((nextFlightNumber: string, nextDate: string) => {
    const normalized = normalizeFlightNumber(nextFlightNumber);
    const key = `${normalized}|${nextDate}`;

    if (
      (lastRequestedKeyRef.current === key || lastResolvedKeyRef.current === key) &&
      (flightFetcher.state !== "idle" || flightFetcher.data?.flight != null)
    ) {
      return;
    }

    lastRequestedKeyRef.current = key;
    lastResolvedKeyRef.current = null;
    lastAppliedFlightIdRef.current = null;
    const params = new URLSearchParams({
      flightNumber: normalized,
      date: nextDate,
    });
    void flightFetcher.load(`/api/search-flight?${params}`);
  });

  useEffect(() => {
    if (!flightNumber || !date || !isCompleteFlightNumber(flightNumber)) {
      lastUrlKeyRef.current = null;
      return;
    }

    const key = `${normalizeFlightNumber(flightNumber)}|${date}`;

    if (
      lastUrlKeyRef.current === key ||
      lastRequestedKeyRef.current === key ||
      lastResolvedKeyRef.current === key
    ) {
      lastUrlKeyRef.current = key;
      return;
    }

    lastUrlKeyRef.current = key;
    loadFlight(flightNumber, date);
  }, [date, flightNumber]);

  useEffect(() => {
    if (flightFetcher.state !== "idle") {
      return;
    }

    const flight = flightFetcher.data?.flight;

    if (flightFetcher.data === undefined) {
      return;
    }

    if (!flight) {
      lastRequestedKeyRef.current = null;
      lastResolvedKeyRef.current = null;
      setValidatedKey(null);
      return;
    }

    const requestedKey = lastRequestedKeyRef.current;
    const requestedDate = requestedKey?.split("|")[1] ?? date;
    const resolvedKey = requestedDate
      ? `${normalizeFlightNumber(flight.flightNumber)}|${requestedDate}`
      : null;
    lastResolvedKeyRef.current = resolvedKey;
    setValidatedKey(requestedKey ?? resolvedKey);

    if (lastAppliedFlightIdRef.current === flight.flightId) {
      return;
    }

    lastAppliedFlightIdRef.current = flight.flightId;
    notifyFlightFound(flight);
  }, [date, flightFetcher.data, flightFetcher.state]);

  const requestDuration = useEffectEvent((nextDestination: string) => {
    const params = new URLSearchParams({ destination: nextDestination });
    void durationFetcher.load(`/api/calculate-trip-duration?${params}`);
  });
  const clearDuration = useEffectEvent(() => {
    if (durationFetcher.data) {
      durationFetcher.reset();
    }
  });

  const activeDestination = destination?.trim() ?? "";

  useEffect(() => {
    if (!activeDestination) {
      lastDestinationRef.current = null;
      setResolvedDestination(null);
      if (durationFetcher.state === "idle") {
        clearDuration();
      }
      return;
    }

    if (
      lastDestinationRef.current === activeDestination &&
      (durationFetcher.state !== "idle" || durationFetcher.data !== undefined)
    ) {
      return;
    }

    lastDestinationRef.current = activeDestination;
    setResolvedDestination(null);
    requestDuration(activeDestination);
  }, [activeDestination, durationFetcher.data, durationFetcher.state]);

  useEffect(() => {
    if (durationFetcher.state !== "idle" || durationFetcher.data === undefined) {
      return;
    }

    setResolvedDestination(lastDestinationRef.current);
  }, [durationFetcher.data, durationFetcher.state]);

  const flightResult = flightFetcher.state === "idle" ? flightFetcher.data : undefined;
  const hasResolvedCurrentDuration =
    Boolean(activeDestination) &&
    durationFetcher.state === "idle" &&
    resolvedDestination === activeDestination;
  const durationResult = hasResolvedCurrentDuration ? durationFetcher.data : undefined;

  return {
    searchFlight: (nextFlightNumber: string, nextDate: string) => {
      loadFlight(nextFlightNumber, nextDate);
    },
    resetFlight: () => {
      lastAppliedFlightIdRef.current = null;
      lastRequestedKeyRef.current = null;
      lastResolvedKeyRef.current = null;
      setValidatedKey(null);
      flightFetcher.reset();
    },
    isValidatingFlight: flightFetcher.state !== "idle",
    validatedKey: flightResult?.flight ? validatedKey : null,
    flight: flightResult?.flight ?? null,
    flightError: flightResult?.error ?? null,
    flightWarning: flightResult?.warning ?? null,
    calculateDuration: (nextDestination: string) => {
      const next = nextDestination.trim();

      if (!next) {
        return;
      }

      if (
        lastDestinationRef.current === next &&
        resolvedDestination === next &&
        durationFetcher.data?.duration != null
      ) {
        return;
      }

      lastDestinationRef.current = next;
      setResolvedDestination(null);
      const params = new URLSearchParams({ destination: next });
      void durationFetcher.load(`/api/calculate-trip-duration?${params}`);
    },
    resetDuration: () => {
      lastDestinationRef.current = null;
      setResolvedDestination(null);
      durationFetcher.reset();
    },
    isCalculatingDuration: Boolean(activeDestination) && !hasResolvedCurrentDuration,
    tripDuration: durationResult?.duration ?? null,
    tripDurationError: durationResult?.error ?? null,
  };
}
