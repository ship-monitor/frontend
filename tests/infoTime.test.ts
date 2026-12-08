import { describe, it, expect } from "vitest";
import { formatDate, formatInfoTime } from "@/utils/datetime";

const at = (year: number, month: number, day: number, hours: number, minutes: number) =>
  new Date(year, month - 1, day, hours, minutes).getTime();

describe("formatInfoTime", () => {
  it("shows only the clock time for today", () => {
    const now = at(2026, 1, 1, 13, 0);

    expect(formatInfoTime(at(2026, 1, 1, 12, 30), now)).toBe("12:30");
    expect(formatInfoTime(at(2026, 1, 1, 0, 5), now)).toBe("00:05");
  });

  it("adds the date once the day has passed", () => {
    expect(formatInfoTime(at(2025, 12, 31, 23, 50), at(2026, 1, 1, 0, 10))).toBe(
      "23:50 31.12.25"
    );
    expect(formatInfoTime(at(2026, 1, 1, 12, 30), at(2026, 1, 2, 9, 0))).toBe(
      "12:30 01.01.26"
    );
  });

  it("pads single digits and keeps the minutes", () => {
    expect(formatInfoTime(at(2026, 3, 5, 8, 7), at(2026, 3, 6, 9, 0))).toBe(
      "08:07 05.03.26"
    );
  });
});

describe("formatDate", () => {
  it("formats the local date as day.month.year", () => {
    expect(formatDate(at(2026, 12, 8, 21, 0))).toBe("08.12.2026");
  });

  it("pads single digits", () => {
    expect(formatDate(at(2026, 3, 5, 8, 7))).toBe("05.03.2026");
  });
});
