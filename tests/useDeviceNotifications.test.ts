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
import { useDeviceNotifications } from "@/composables/useDeviceNotifications";

const mocked = vi.mocked(getDeviceNotifications);

const AT = Date.parse("2026-11-28T10:00:00Z");

const raw = (id: string, deviceId: string): DeviceNotification => ({
  id,
  deviceId,
  sensorId: `${deviceId}-s1`,
  type: "temperature-high",
  severity: "critical",
  occurredAt: AT,
  isRead: false,
  data: { temperature: -16 },
});

const firstPage = (
  ...items: DeviceNotification[]
): Result<NotificationPage, string> =>
  Result.ok({ items, nextCursor: null, hasMore: false });

const many = (
  count: number,
  deviceId: string,
  prefix = "n"
): DeviceNotification[] =>
  Array.from({ length: count }, (_, index) =>
    raw(`${deviceId}-${prefix}-${index}`, deviceId)
  );

const page = (
  items: DeviceNotification[],
  nextCursor: string | null = null
): Result<NotificationPage, string> =>
  firstPage(...items).map((list) => ({
    ...list,
    nextCursor,
    hasMore: nextCursor !== null,
  }));

const noSensors = computed(
  (): Array<{ id: string; displayName: string }> => []
);

describe("useDeviceNotifications", () => {
  beforeEach(() => {
    mocked.mockReset();
  });

  it("loads the first page and names sensors from their list", async () => {
    mocked.mockResolvedValue(firstPage(raw("n1", "d1"), raw("n2", "d1")));
    const sensors = computed(() => [{ id: "d1-s1", displayName: "Морозилка" }]);

    const feed = useDeviceNotifications(
      computed(() => "d1"),
      sensors
    );
    expect(feed.loading.value).toBe(true);
    await feed.reload();

    expect(mocked).toHaveBeenCalledTimes(1);
    expect(mocked).toHaveBeenCalledWith("d1");
    expect(feed.loading.value).toBe(false);
    expect(feed.loadError.value).toBe("");
    expect(feed.items.value).toMatchObject([
      { id: "n1", sensorName: "Морозилка", title: "Температура выше нормы" },
      { id: "n2", sensorName: "Морозилка" },
    ]);
  });

  it("names sensors once their list arrives", async () => {
    mocked.mockResolvedValue(firstPage(raw("n1", "d1")));
    const sensors = ref<Array<{ id: string; displayName: string }>>([]);

    const feed = useDeviceNotifications(
      computed(() => "d1"),
      computed(() => sensors.value)
    );
    await feed.reload();
    expect(feed.items.value[0]?.sensorName).toBeNull();

    sensors.value = [{ id: "d1-s1", displayName: "Морозилка" }];
    expect(feed.items.value[0]?.sensorName).toBe("Морозилка");
  });

  it("reloads on device change and drops the answer of the previous one", async () => {
    let release: (page: Result<NotificationPage, string>) => void = () => {};
    mocked.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    );
    mocked.mockResolvedValue(firstPage(raw("n2", "d2")));
    const deviceId = ref("d1");

    const feed = useDeviceNotifications(
      computed(() => deviceId.value),
      noSensors
    );
    void feed.reload();

    deviceId.value = "d2";
    await vi.waitFor(() =>
      expect(feed.items.value.map((i) => i.id)).toEqual(["n2"])
    );

    release(firstPage(raw("stale", "d1")));
    await Promise.resolve();
    await Promise.resolve();

    expect(feed.items.value.map((i) => i.id)).toEqual(["n2"]);
    expect(feed.loading.value).toBe(false);
  });

  it("reports load errors", async () => {
    mocked.mockResolvedValue(Result.err("Нет доступа"));

    const feed = useDeviceNotifications(
      computed(() => "d1"),
      noSensors
    );
    await feed.reload();

    expect(feed.loadError.value).toBe("Нет доступа");
    expect(feed.items.value).toEqual([]);
    expect(feed.loading.value).toBe(false);
  });

  it("rejects an empty device id without a request", async () => {
    const feed = useDeviceNotifications(
      computed(() => ""),
      noSensors
    );
    await feed.reload();

    expect(mocked).not.toHaveBeenCalled();
    expect(feed.loadError.value).toBe("Некорректный идентификатор устройства");
    expect(feed.loading.value).toBe(false);
  });

  it("shows five at a time and hides the button when there is nothing more", async () => {
    mocked.mockResolvedValue(page(many(5, "d1")));
    const feed = useDeviceNotifications(
      computed(() => "d1"),
      noSensors
    );
    await feed.reload();

    expect(feed.items.value).toHaveLength(5);
    expect(feed.visible.value).toHaveLength(5);
    expect(feed.canShowMore.value).toBe(false);
  });

  it("reveals the loaded rest five at a time without a request", async () => {
    mocked.mockResolvedValue(page(many(12, "d1")));
    const feed = useDeviceNotifications(
      computed(() => "d1"),
      noSensors
    );
    await feed.reload();

    expect(feed.visible.value).toHaveLength(5);
    expect(feed.canShowMore.value).toBe(true);

    await feed.showMore();
    expect(feed.visible.value).toHaveLength(10);

    await feed.showMore();
    expect(feed.visible.value).toHaveLength(12);
    expect(feed.canShowMore.value).toBe(false);
    expect(mocked).toHaveBeenCalledTimes(1);
  });

  it("fetches the next page by cursor once the loaded ones run out", async () => {
    mocked
      .mockResolvedValueOnce(page(many(5, "d1"), "cursor-1"))
      .mockResolvedValueOnce(page(many(6, "d1", "next")));
    const feed = useDeviceNotifications(
      computed(() => "d1"),
      noSensors
    );
    await feed.reload();

    await feed.showMore();

    expect(mocked).toHaveBeenLastCalledWith("d1", "cursor-1");
    expect(feed.visible.value).toHaveLength(10);
    expect(feed.loadingMore.value).toBe(false);

    await feed.showMore();

    expect(mocked).toHaveBeenCalledTimes(2);
    expect(feed.visible.value.map((item) => item.id)).toEqual([
      ...many(5, "d1").map((item) => item.id),
      ...many(6, "d1", "next").map((item) => item.id),
    ]);
    expect(feed.canShowMore.value).toBe(false);
  });

  it("keeps offering more while the server has more pages", async () => {
    mocked
      .mockResolvedValueOnce(page(many(5, "d1"), "cursor-1"))
      .mockResolvedValueOnce(page(many(2, "d1", "next"), "cursor-2"))
      .mockResolvedValueOnce(page(many(1, "d1", "last")));
    const feed = useDeviceNotifications(
      computed(() => "d1"),
      noSensors
    );
    await feed.reload();

    await feed.showMore();

    expect(feed.visible.value).toHaveLength(7);
    expect(feed.hasMore.value).toBe(true);
    expect(feed.canShowMore.value).toBe(true);

    await feed.showMore();

    expect(mocked).toHaveBeenLastCalledWith("d1", "cursor-2");
    expect(feed.visible.value.map((item) => item.id)).toEqual([
      ...many(5, "d1").map((item) => item.id),
      ...many(2, "d1", "next").map((item) => item.id),
      "d1-last-0",
    ]);
    expect(feed.canShowMore.value).toBe(false);
    expect(mocked).toHaveBeenCalledTimes(3);
  });

  it("skips the rows the next page repeats", async () => {
    const first = many(5, "d1");
    mocked
      .mockResolvedValueOnce(page(first, "cursor-1"))
      .mockResolvedValueOnce(
        page([...first.slice(4), ...many(3, "d1", "next")])
      );
    const feed = useDeviceNotifications(
      computed(() => "d1"),
      noSensors
    );
    await feed.reload();

    await feed.showMore();

    expect(feed.items.value).toHaveLength(8);
    expect(feed.visible.value).toHaveLength(8);
  });

  it("keeps the rows and reports an error when the next page fails", async () => {
    mocked
      .mockResolvedValueOnce(page(many(5, "d1"), "cursor-1"))
      .mockResolvedValueOnce(Result.err("Нет доступа"))
      .mockResolvedValueOnce(page(many(2, "d1", "next")));
    const feed = useDeviceNotifications(
      computed(() => "d1"),
      noSensors
    );
    await feed.reload();

    await feed.showMore();

    expect(feed.loadMoreError.value).toBe("Нет доступа");
    expect(feed.visible.value).toHaveLength(5);
    expect(feed.loadingMore.value).toBe(false);
    expect(feed.canShowMore.value).toBe(true);

    await feed.showMore();

    expect(feed.loadMoreError.value).toBe("");
    expect(feed.visible.value).toHaveLength(7);
    expect(mocked).toHaveBeenLastCalledWith("d1", "cursor-1");
  });

  it("does not request the next page twice at once", async () => {
    let release: (page: Result<NotificationPage, string>) => void = () => {};
    mocked
      .mockResolvedValueOnce(page(many(5, "d1"), "cursor-1"))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            release = resolve;
          })
      );
    const feed = useDeviceNotifications(
      computed(() => "d1"),
      noSensors
    );
    await feed.reload();

    const first = feed.showMore();
    const second = feed.showMore();
    expect(feed.loadingMore.value).toBe(true);
    expect(mocked).toHaveBeenCalledTimes(2);

    release(page(many(2, "d1", "next")));
    await Promise.all([first, second]);

    expect(feed.visible.value).toHaveLength(7);
    expect(feed.loadingMore.value).toBe(false);
  });

  it("resets the window on reload", async () => {
    mocked.mockResolvedValue(page(many(7, "d1")));
    const feed = useDeviceNotifications(
      computed(() => "d1"),
      noSensors
    );
    await feed.reload();
    await feed.showMore();
    expect(feed.visible.value).toHaveLength(7);

    await feed.reload();

    expect(feed.visible.value).toHaveLength(5);
    expect(feed.canShowMore.value).toBe(true);
  });

  it("drops a late next page after the device changed", async () => {
    let release: (page: Result<NotificationPage, string>) => void = () => {};
    mocked
      .mockResolvedValueOnce(page(many(5, "d1"), "cursor-1"))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            release = resolve;
          })
      )
      .mockResolvedValueOnce(firstPage(raw("d2-0", "d2")));
    const deviceId = ref("d1");

    const feed = useDeviceNotifications(
      computed(() => deviceId.value),
      noSensors
    );
    await feed.reload();
    const pending = feed.showMore();
    expect(feed.loadingMore.value).toBe(true);

    deviceId.value = "d2";
    await vi.waitFor(() =>
      expect(feed.items.value.map((i) => i.id)).toEqual(["d2-0"])
    );

    release(page(many(3, "d1", "next")));
    await pending;

    expect(feed.items.value.map((i) => i.id)).toEqual(["d2-0"]);
    expect(feed.visible.value).toHaveLength(1);
    expect(feed.loadingMore.value).toBe(false);
    expect(feed.canShowMore.value).toBe(false);
  });
});
