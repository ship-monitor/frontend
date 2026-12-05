import { describe, it, expect } from "vitest";
import type { DeviceNotification } from "@/data";
import {
  filterNotifications,
  formatNotificationTime,
  groupNotificationsByDay,
  notificationDayLabel,
  notificationItem,
  notificationPlace,
  notificationRingClass,
  notificationValueClass,
  parseSeverityFilter,
  SEVERITY_FILTERS,
  type NotificationItem,
} from "@/utils/notifications";

const NOW = new Date(2026, 10, 28, 12, 0, 0).getTime();

const at = (daysAgo: number, hours: number): number => {
  const date = new Date(2026, 10, 28);
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hours, 30, 0, 0);
  return date.getTime();
};

const raw = (
  overrides: Partial<DeviceNotification> = {}
): DeviceNotification => ({
  id: "n1",
  deviceId: "d1",
  sensorId: "s1",
  type: "temperature-high",
  severity: "critical",
  occurredAt: at(0, 10),
  isRead: false,
  data: { temperature: -16.04 },
  ...overrides,
});

const item = (overrides: Partial<NotificationItem>): NotificationItem => ({
  id: "n1",
  deviceId: "d1",
  sensorId: "s1",
  deviceName: "Сектор 1",
  sensorName: "coldstat-sensor-1",
  title: "Температура выше нормы",
  type: "temperature-high",
  severity: "critical",
  occurredAt: at(0, 10),
  value: "-16.0°C",
  isRead: false,
  ...overrides,
});

describe("notificationItem", () => {
  it("maps a sensor notification to a display item", () => {
    expect(notificationItem(raw(), "Сектор 1", "Морозилка")).toEqual(
      item({ sensorName: "Морозилка" })
    );
  });

  it("keeps the read flag", () => {
    expect(
      notificationItem(raw({ isRead: true }), "Сектор 1", null).isRead
    ).toBe(true);
  });

  it("keeps unknown types as titles and drops values of device events", () => {
    const mapped = notificationItem(
      raw({ sensorId: null, type: "firmware-updated", severity: "info" }),
      "Хаб",
      null
    );

    expect(mapped).toMatchObject({
      sensorId: null,
      deviceName: "Хаб",
      sensorName: null,
      title: "firmware-updated",
      type: "firmware-updated",
      severity: "info",
      value: null,
    });
  });

  it("drops a temperature that is not a finite number", () => {
    const mapped = notificationItem(
      raw({ data: { temperature: Number.NaN } }),
      "Сектор 1",
      null
    );

    expect(mapped.value).toBeNull();
  });
});

describe("notificationRingClass", () => {
  it("colors temperature alerts by direction rather than severity", () => {
    expect(notificationRingClass(item({ type: "temperature-high" }))).toBe(
      "border-red-500 text-red-600"
    );
    expect(
      notificationRingClass(item({ type: "temperature-low", severity: "info" }))
    ).toBe("border-sky-500 text-sky-600");
  });

  it("falls back to severity for other notification types", () => {
    expect(notificationRingClass(item({ type: "firmware-updated" }))).toBe(
      "border-red-500 text-red-600"
    );
    expect(
      notificationRingClass(item({ type: "firmware-updated", severity: "warning" }))
    ).toBe("border-amber-500 text-amber-600");
  });
});

describe("notificationValueClass", () => {
  it("colors the value by direction and falls back to severity", () => {
    expect(notificationValueClass(item({ type: "temperature-low" }))).toBe(
      "text-sky-600"
    );
    expect(notificationValueClass(item({ type: "firmware-updated" }))).toBe(
      "text-red-600"
    );
    expect(
      notificationValueClass(item({ type: "firmware-updated", severity: "info" }))
    ).toBe("text-ink-900");
  });
});

describe("parseSeverityFilter", () => {
  it("accepts known severities", () => {
    expect(parseSeverityFilter("critical")).toBe("critical");
    expect(parseSeverityFilter("warning")).toBe("warning");
    expect(parseSeverityFilter("info")).toBe("info");
  });

  it("falls back to all for anything else", () => {
    expect(parseSeverityFilter("fatal")).toBe("all");
    expect(parseSeverityFilter(undefined)).toBe("all");
    expect(parseSeverityFilter(["critical"])).toBe("all");
  });

  it("offers every severity once plus the all option", () => {
    expect(SEVERITY_FILTERS.map((option) => option.value)).toEqual([
      "all",
      "critical",
      "warning",
      "info",
    ]);
    expect(SEVERITY_FILTERS.every((option) => option.label.length > 0)).toBe(
      true
    );
  });
});

describe("filterNotifications", () => {
  const items = [
    item({ id: "1", deviceId: "a", severity: "critical" }),
    item({ id: "2", deviceId: "a", severity: "warning" }),
    item({ id: "3", deviceId: "b", severity: "info" }),
  ];

  it("returns everything without filters", () => {
    expect(
      filterNotifications(items, { severity: "all", deviceId: "" })
    ).toEqual(items);
  });

  it("filters by severity", () => {
    expect(
      filterNotifications(items, { severity: "warning", deviceId: "" }).map(
        (entry) => entry.id
      )
    ).toEqual(["2"]);
  });

  it("filters by device", () => {
    expect(
      filterNotifications(items, { severity: "all", deviceId: "b" }).map(
        (entry) => entry.id
      )
    ).toEqual(["3"]);
  });

  it("combines both filters", () => {
    expect(
      filterNotifications(items, { severity: "critical", deviceId: "a" }).map(
        (entry) => entry.id
      )
    ).toEqual(["1"]);
    expect(
      filterNotifications(items, { severity: "critical", deviceId: "b" })
    ).toEqual([]);
  });
});

describe("notificationPlace", () => {
  it("puts the hub before the sensor", () => {
    expect(notificationPlace(item({}), true)).toBe(
      "Сектор 1 · coldstat-sensor-1"
    );
  });

  it("can skip the hub and copes with a missing sensor", () => {
    expect(notificationPlace(item({}), false)).toBe("coldstat-sensor-1");
    expect(notificationPlace(item({ sensorName: null }), true)).toBe(
      "Сектор 1"
    );
  });
});

describe("formatNotificationTime", () => {
  it("shows only the clock time of a notification", () => {
    expect(formatNotificationTime(at(0, 9))).toBe("09:30");
    expect(formatNotificationTime(at(40, 23))).toBe("23:30");
  });
});

describe("notificationDayLabel", () => {
  it("names today, yesterday and older days", () => {
    expect(notificationDayLabel(at(0, 9), NOW)).toBe("сегодня");
    expect(notificationDayLabel(at(1, 9), NOW)).toBe("вчера");
    expect(notificationDayLabel(at(3, 9), NOW)).toBe("25.11.2026");
  });

  it("crosses the month boundary", () => {
    const march = new Date(2026, 2, 1, 9, 0, 0).getTime();
    const february = new Date(2026, 1, 28, 18, 0, 0).getTime();
    const january = new Date(2026, 0, 31, 18, 0, 0).getTime();

    expect(notificationDayLabel(february, march)).toBe("вчера");
    expect(notificationDayLabel(january, march)).toBe("31.01.2026");
  });
});

describe("groupNotificationsByDay", () => {
  it("groups notifications by their day keeping the newest first", () => {
    const items = [
      item({ id: "1", occurredAt: at(0, 12) }),
      item({ id: "2", occurredAt: at(0, 9) }),
      item({ id: "3", occurredAt: at(1, 18) }),
      item({ id: "4", occurredAt: at(5, 8) }),
    ];

    expect(
      groupNotificationsByDay(items, NOW).map((group) => [
        group.label,
        group.items.map((entry) => entry.id),
      ])
    ).toEqual([
      ["сегодня", ["1", "2"]],
      ["вчера", ["3"]],
      ["23.11.2026", ["4"]],
    ]);
  });

  it("merges the same day even when its notifications are not adjacent", () => {
    const items = [
      item({ id: "1", occurredAt: at(0, 12) }),
      item({ id: "2", occurredAt: at(2, 12) }),
      item({ id: "3", occurredAt: at(0, 9) }),
    ];

    expect(
      groupNotificationsByDay(items, NOW).map((group) => [
        group.key,
        group.items.map((entry) => entry.id),
      ])
    ).toEqual([
      ["2026-11-28", ["1", "3"]],
      ["2026-11-26", ["2"]],
    ]);
  });

  it("returns no groups without notifications", () => {
    expect(groupNotificationsByDay([], NOW)).toEqual([]);
  });
});
