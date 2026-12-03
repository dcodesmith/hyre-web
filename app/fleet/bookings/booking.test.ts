import { describe, expect, it } from "vitest";
import { formatBookingChauffeur } from "./booking";

describe("formatBookingChauffeur", () => {
  it("returns Unassigned when no chauffeur is assigned", () => {
    expect(formatBookingChauffeur({ chauffeur: null })).toBe("Unassigned");
  });

  it("returns Assigned chauffeur when an assigned chauffeur has no name", () => {
    expect(
      formatBookingChauffeur({
        chauffeur: { id: "ch-1", name: null, image: null },
      }),
    ).toBe("Assigned chauffeur");
    expect(
      formatBookingChauffeur({
        chauffeur: { id: "ch-1", name: "   ", image: null },
      }),
    ).toBe("Assigned chauffeur");
  });

  it("returns the trimmed chauffeur name when present", () => {
    expect(
      formatBookingChauffeur({
        chauffeur: { id: "ch-1", name: "  Bola Adebayo  ", image: null },
      }),
    ).toBe("Bola Adebayo");
  });
});
