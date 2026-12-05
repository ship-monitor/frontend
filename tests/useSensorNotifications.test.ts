import { describe, it, expect, vi, beforeEach } from "vitest";
import { computed, ref } from "vue";
import { Result } from "true-myth";

vi.mock("@/data", () => ({
  getDeviceNotifications: vi.fn(),
}));

import {
  getDeviceNotifications,
  type DeviceNotification,
  type NotificationPage,
} from "@/data";
import { useSensorNotifications } from "@/composables/useSensorNotifications";

const mocked = vi.mocked(getDeviceNotifications);

const AT = Date.parse("2026-11-28T10:00:00Z");

const raw = (
  id: string,
  sensorId: string,
  minutesAgo = 0
): DeviceNotification => ({
  id,
  deviceId: "d1",
  sensorId,
  type: "temperature-high",
  severity: "critical",
  occurredAt: AT - minutesAgo * 60_000,
  isRead: false,
  data: { temperature: -16 },
});

const page = (
  items: DeviceNotification[],
  nextCursor: string | null = null
): Result<NotificationPage, string> =>
  Result.ok({ items, nextCursor, hasMore: nextCursor !== null });

const feedFor = (device: string, sensor: string, name = "") =>
  useSensorNotifications(
    computed(() => device),
    computed(() => sensor),
    computed(() => name)
  );

describe("useSensorNotifications", () => {
  beforeEach(() => {
    mocked.mockReset();
  });

  it("keeps only the sensor's notifications, newest first", async () => {
    mocked.mockResolvedValue(
      page([raw("other", "s2"), raw("n2", "s1", 30), raw("n1", "s1")])
    );

    const feed = feedFor("d1", "s1");
    expect(feed.loading.value).toBe(true);
    await feed.reload();

    expect(mocked).toHaveBeenCalledTimes(1);
    expect(mocked).toHaveBeenCalledWith("d1", undefined, 100);
    expect(feed.loading.value).toBe(false);
    expect(feed.loadError.value).toBe("");
    expect(feed.items.value).toMatchObject([
      { id: "n1", title: "Температура выше нормы", sensorName: null },
      { id: "n2", sensorName: null },
    ]);
  });

  it("names the sensor in every notification", async () => {
    mocked.mockResolvedValue(page([raw("n2", "s1", 30), raw("n1", "s1")]));

    const feed = feedFor("d1", "s1", "Холодильник");
    await feed.reload();

    expect(feed.items.value.map((item) => item.sensorName)).toEqual([
      "Холодильник",
      "Холодильник",
    ]);
  });

  it("picks up the sensor name when it arrives later", async () => {
    mocked.mockResolvedValue(page([raw("n1", "s1")]));
    const name = ref("");

    const feed = useSensorNotifications(
      computed(() => "d1"),
      computed(() => "s1"),
      computed(() => name.value)
    );
    await feed.reload();
    expect(feed.items.value[0]?.sensorName).toBeNull();

    name.value = "Холодильник";

    expect(feed.items.value[0]?.sensorName).toBe("Холодильник");
    expect(mocked).toHaveBeenCalledTimes(1);
  });

  it("asks for the next page until the sensor has enough", async () => {
    mocked
      .mockResolvedValueOnce(
        page([raw("n2", "s1", 30), raw("n1", "s1")], "cursor-1")
      )
      .mockResolvedValueOnce(
        page([
          raw("n6", "s1", 90),
          raw("n5", "s1", 80),
          raw("n4", "s1", 70),
          raw("n3", "s1", 60),
        ])
      );

    const feed = feedFor("d1", "s1");
    await feed.reload();

    expect(mocked).toHaveBeenLastCalledWith("d1", "cursor-1", 100);
    expect(feed.items.value.map((item) => item.id)).toEqual([
      "n1",
      "n2",
      "n3",
      "n4",
      "n5",
    ]);
  });

  it("stops after the first page when the sensor already has enough", async () => {
    mocked.mockResolvedValue(
      page(
        ["a", "b", "c", "d", "e", "f"].map((id, index) => raw(id, "s1", index)),
        "cursor-1"
      )
    );

    const feed = feedFor("d1", "s1");
    await feed.reload();

    expect(mocked).toHaveBeenCalledTimes(1);
    expect(feed.items.value).toHaveLength(5);
  });

  it("reports the error when nothing could be loaded", async () => {
    mocked.mockResolvedValue(Result.err("Нет доступа"));

    const feed = feedFor("d1", "s1");
    await feed.reload();

    expect(feed.loadError.value).toBe("Нет доступа");
    expect(feed.items.value).toEqual([]);
    expect(feed.loading.value).toBe(false);
  });

  it("keeps what was found when a later page fails", async () => {
    mocked
      .mockResolvedValueOnce(page([raw("n1", "s1")], "cursor-1"))
      .mockResolvedValueOnce(Result.err("Нет доступа"));

    const feed = feedFor("d1", "s1");
    await feed.reload();

    expect(feed.loadError.value).toBe("");
    expect(feed.items.value.map((item) => item.id)).toEqual(["n1"]);
  });

  it("shows no notifications when the sensor has none", async () => {
    mocked.mockResolvedValue(page([raw("other", "s2")]));

    const feed = feedFor("d1", "s1");
    await feed.reload();

    expect(feed.items.value).toEqual([]);
    expect(feed.loadError.value).toBe("");
  });

  it("rejects an empty id without a request", async () => {
    const feed = feedFor("d1", "");
    await feed.reload();

    expect(mocked).not.toHaveBeenCalled();
    expect(feed.loadError.value).toBe("Некорректный идентификатор устройства");
    expect(feed.loading.value).toBe(false);
  });

  it("drops the answer of the previous sensor", async () => {
    let release: (page: Result<NotificationPage, string>) => void = () => {};
    mocked.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    );
    mocked.mockResolvedValue(page([raw("n2", "s2")]));
    const sensor = ref("s1");

    const feed = useSensorNotifications(
      computed(() => "d1"),
      computed(() => sensor.value),
      computed(() => "")
    );
    void feed.reload();

    sensor.value = "s2";
    await vi.waitFor(() =>
      expect(feed.items.value.map((item) => item.id)).toEqual(["n2"])
    );

    release(page([raw("stale", "s1")]));
    await Promise.resolve();
    await Promise.resolve();

    expect(feed.items.value.map((item) => item.id)).toEqual(["n2"]);
    expect(feed.loading.value).toBe(false);
  });
});
