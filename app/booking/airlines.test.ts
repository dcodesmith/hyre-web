import { describe, expect, it } from "vitest";

import {
  extractFlightDigits,
  filterAirlines,
  formatAirlineFlight,
  shouldSuggestAirlines,
} from "~/booking/airlines";

const britishAirways = {
  id: "1355",
  name: "British Airways",
  iata: "BA",
  icao: "BAW",
};

const airPeace = {
  id: "19866",
  name: "Air Peace",
  iata: "P4",
  icao: "APK",
};

describe("airline suggestions", () => {
  it("suggests after two characters, a flight number, or an airline name", () => {
    expect(shouldSuggestAirlines("B")).toBe(false);
    expect(shouldSuggestAirlines("BA")).toBe(true);
    expect(shouldSuggestAirlines("BA74")).toBe(true);
    expect(shouldSuggestAirlines("british")).toBe(true);
    expect(shouldSuggestAirlines("Air Peace")).toBe(true);
  });

  it("matches IATA, ICAO, and airline names including updated Nigerian carriers", () => {
    expect(filterAirlines("BA").map((airline) => airline.iata)).toEqual(["BA"]);
    expect(filterAirlines("BAW").map((airline) => airline.iata)).toEqual(["BA"]);
    expect(filterAirlines("air").some((airline) => airline.iata === "AF")).toBe(true);
    expect(filterAirlines("Ibom").map((airline) => airline.iata)).toEqual(["QI"]);
    expect(filterAirlines("VK").map((airline) => airline.name)).toEqual(["ValueJet"]);
    expect(filterAirlines("Q9").map((airline) => airline.name)).toEqual(["Green Africa"]);
    expect(filterAirlines("OF").map((airline) => airline.name)).toEqual(["Overland Airways"]);
  });

  it("extracts digits after the airline code", () => {
    expect(extractFlightDigits("BA74", britishAirways)).toBe("74");
    expect(extractFlightDigits("BAW74", britishAirways)).toBe("74");
    expect(extractFlightDigits("P47579", airPeace)).toBe("7579");
    expect(extractFlightDigits("P4", airPeace)).toBe("");
    expect(formatAirlineFlight(britishAirways, "74")).toBe("BA74");
  });
});
