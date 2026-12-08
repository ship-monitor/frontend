import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/api", () => ({
  getDeviceMetricsByName: vi.fn(),
  getSensorMetricsByName: vi.fn(),
  getSensors: vi.fn(),
}));

import {
  getDeviceMetricsByName,
  getSensorMetricsByName,
  getSensors,
} from "@/api";
import {
  getDeviceMetricsSummary,
  getSensorMetricsSummary,
  getSensorTemperature,
  getSensorsWithTemperatures,
} from "@/data";

const mockedDeviceMetrics = vi.mocked(getDeviceMetricsByName);
const mockedSensorMetrics = vi.mocked(getSensorMetricsByName);
const mockedGetSensors = vi.mocked(getSensors);

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const PAGE_LIMIT = 1000;
const LATEST_LIMIT = 10;

const BATTERY = "battery-level";
const POWER = "power-connected";
const TEMPERATURE = "temperature";

type Sample = { name: string; value: number; timestamp: number };
type Query = { $from?: string; to?: string; limit?: number };

const series = (
  from: number,
  to: number,
  step: number,
  name: string
): Sample[] => {
  const points: Sample[] = [];
  for (let t = from; t <= to; t += step) {
    points.push({ name, value: points.length, timestamp: t });
  }
  return points;
};

const newest = (dataset: Sample[], name: string): Sample => {
  const points = dataset.filter((point) => point.name === name);
  return points[points.length - 1]!;
};

const wholeSeconds = (timestamp: number) =>
  Math.floor(timestamp / 1000) * 1000;

const page = (metric: string, points: Sample[]) =>
  points.length === 0
    ? { status: 204, data: "", headers: new Headers() }
    : {
        status: 200,
        data: {
          name: metric,
          type: "gauge",
          unit: "",
          values: points.map((point) => ({
            ...point,
            timestamp: new Date(wholeSeconds(point.timestamp)).toISOString(),
          })),
        },
        headers: new Headers(),
      };

const windowOf = (dataset: Sample[], metric: string, query: Query = {}) => {
  const from =
    query.$from === undefined ? null : wholeSeconds(Date.parse(query.$from));
  const to = query.to === undefined ? null : wholeSeconds(Date.parse(query.to));

  return dataset
    .filter(
      (point) =>
        point.name === metric &&
        (from === null || point.timestamp >= from) &&
        (to === null || point.timestamp <= to)
    )
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, query.limit ?? 100);
};

const serveDevice =
  (dataset: Sample[]) =>
  (_deviceId: string, metric: string, query: Query = {}) =>
    Promise.resolve(page(metric, windowOf(dataset, metric, query)));

const serveSensor =
  (dataset: Sample[]) =>
  (_deviceId: string, _sensorId: string, metric: string, query: Query = {}) =>
    Promise.resolve(page(metric, windowOf(dataset, metric, query)));

const serverError = () =>
  Promise.resolve({
    status: 500,
    data: { type: "error", title: "Error", status: 500, detail: "boom" },
    headers: new Headers(),
  });

const queryOf = (call: unknown[] | undefined, metricAt = 1): Query =>
  (call?.[metricAt + 1] ?? {}) as Query;

const serveTwoSensors = () => {
  mockedGetSensors.mockResolvedValue({
    status: 200,
    data: {
      sensors: [
        { id: "s1", name: "a", deviceId: "d1", displayName: "Морозилка" },
        { id: "s2", name: "b", deviceId: "d1", displayName: "Камера" },
      ],
    },
    headers: new Headers(),
  } as never);
};

describe("latest metric value", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("takes the newest point of a live device, not the oldest ones", async () => {
    const base = wholeSeconds(Date.now() - SECOND);
    const dataset = [
      ...series(base - 20 * HOUR, base, 30 * SECOND, BATTERY),
      ...series(base - 20 * HOUR, base, 30 * SECOND, POWER),
    ];
    mockedDeviceMetrics.mockImplementation(serveDevice(dataset) as never);

    const result = await getDeviceMetricsSummary("d1");

    expect(result.isOk).toBe(true);
    result.map((summary) => {
      expect(summary.batteryLevel).toBe(newest(dataset, BATTERY).value);
      expect(summary.batteryUpdatedAt).toBe(newest(dataset, BATTERY).timestamp);
      expect(summary.powerUpdatedAt).toBe(newest(dataset, POWER).timestamp);
    });
    expect(mockedDeviceMetrics).toHaveBeenCalledTimes(2);
  });

  it("asks for the newest points of the whole history without a time range", async () => {
    mockedDeviceMetrics.mockImplementation(serveDevice([]) as never);

    await getDeviceMetricsSummary("d1");

    expect(mockedDeviceMetrics.mock.calls.map((call) => call[1])).toEqual(
      expect.arrayContaining([BATTERY, POWER])
    );
    for (const call of mockedDeviceMetrics.mock.calls) {
      expect(queryOf(call)).toMatchObject({ limit: LATEST_LIMIT });
      expect(queryOf(call).$from).toBeUndefined();
      expect(queryOf(call).to).toBeUndefined();
    }
  });

  it("keeps the last known value of a device that went offline hours ago", async () => {
    const base = wholeSeconds(Date.now() - SECOND);
    const dataset = [
      ...series(base - 20 * HOUR, base - 3 * HOUR, 30 * SECOND, BATTERY),
      ...series(base - 20 * HOUR, base - 3 * HOUR, 30 * SECOND, POWER),
    ];
    mockedDeviceMetrics.mockImplementation(serveDevice(dataset) as never);

    const result = await getDeviceMetricsSummary("d1");

    result.map((summary) => {
      expect(summary.batteryLevel).toBe(newest(dataset, BATTERY).value);
      expect(summary.batteryUpdatedAt).toBe(newest(dataset, BATTERY).timestamp);
    });
  });

  it("keeps the last known value of a device that went offline days ago", async () => {
    const base = wholeSeconds(Date.now() - SECOND);
    const dataset = [
      ...series(base - 4 * DAY, base - 3 * DAY, 30 * SECOND, BATTERY),
      ...series(base - 4 * DAY, base - 3 * DAY, 30 * SECOND, POWER),
    ];
    mockedDeviceMetrics.mockImplementation(serveDevice(dataset) as never);

    const result = await getDeviceMetricsSummary("d1");

    result.map((summary) => {
      expect(summary.batteryLevel).toBe(newest(dataset, BATTERY).value);
      expect(summary.batteryUpdatedAt).toBe(newest(dataset, BATTERY).timestamp);
      expect(summary.powerUpdatedAt).toBe(newest(dataset, POWER).timestamp);
    });
  });

  it("reports no data for a device that never sent metrics", async () => {
    mockedDeviceMetrics.mockImplementation(serveDevice([]) as never);

    const result = await getDeviceMetricsSummary("d1");

    result.map((summary) => {
      expect(summary).toEqual({
        batteryLevel: null,
        batteryUpdatedAt: null,
        powerConnected: null,
        powerUpdatedAt: null,
      });
    });
  });

  it("keeps the other metric when one request fails", async () => {
    const base = wholeSeconds(Date.now() - SECOND);
    const dataset = series(base - HOUR, base, 30 * SECOND, POWER);
    mockedDeviceMetrics.mockImplementation(((
      _id: string,
      metric: string,
      query: Query
    ) =>
      metric === BATTERY
        ? serverError()
        : serveDevice(dataset)(_id, metric, query)) as never);

    const result = await getDeviceMetricsSummary("d1");

    result.map((summary) => {
      expect(summary.batteryLevel).toBeNull();
      expect(summary.powerConnected).toBe(false);
      expect(summary.powerUpdatedAt).toBe(newest(dataset, POWER).timestamp);
    });
  });

  it("reads the sensor summary from the sensor endpoint", async () => {
    const base = wholeSeconds(Date.now() - SECOND);
    const dataset = series(base - HOUR, base, 30 * SECOND, BATTERY);
    mockedSensorMetrics.mockImplementation(serveSensor(dataset) as never);

    const result = await getSensorMetricsSummary("d1", "s1");

    result.map((summary) => {
      expect(summary.batteryLevel).toBe(newest(dataset, BATTERY).value);
    });
    expect(mockedDeviceMetrics).not.toHaveBeenCalled();
    expect(mockedSensorMetrics.mock.calls[0]?.slice(0, 3)).toEqual([
      "d1",
      "s1",
      BATTERY,
    ]);
  });
});

describe("sensor temperature", () => {
  const lastOf = <T>(items: T[]): T | undefined => items[items.length - 1];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the newest reading with the hour of history before it", async () => {
    const base = wholeSeconds(Date.now() - SECOND);
    const dataset = series(base - 3 * HOUR, base, 30 * SECOND, TEMPERATURE);
    mockedSensorMetrics.mockImplementation(serveSensor(dataset) as never);

    const result = await getSensorTemperature("d1", "s1");

    const latest = newest(dataset, TEMPERATURE);
    expect(result.isOk).toBe(true);
    result.map((temperature) => {
      expect(temperature.current).toBe(latest.value);
      expect(temperature.updatedAt).toBe(latest.timestamp);
      expect(temperature.history).toHaveLength(121);
      expect(lastOf(temperature.history)?.timestamp).toBe(latest.timestamp);
      expect(temperature.history[0]?.timestamp).toBe(
        latest.timestamp - 120 * 30 * SECOND
      );
    });

    expect(queryOf(mockedSensorMetrics.mock.calls[1], 2)).toMatchObject({
      $from: new Date(latest.timestamp - HOUR).toISOString(),
    });
    expect(queryOf(mockedSensorMetrics.mock.calls[1], 2).to).toBeUndefined();
  });

  it("ends the history at the last reading of a sensor offline for days", async () => {
    const base = wholeSeconds(Date.now() - SECOND);
    const dataset = series(
      base - 4 * DAY,
      base - 3 * DAY,
      30 * SECOND,
      TEMPERATURE
    );
    mockedSensorMetrics.mockImplementation(serveSensor(dataset) as never);

    const result = await getSensorTemperature("d1", "s1");

    const latest = newest(dataset, TEMPERATURE);
    result.map((temperature) => {
      expect(temperature.current).toBe(latest.value);
      expect(temperature.updatedAt).toBe(latest.timestamp);
      expect(lastOf(temperature.history)?.timestamp).toBe(latest.timestamp);
      expect(temperature.history).toHaveLength(121);
    });
    expect(queryOf(mockedSensorMetrics.mock.calls[0], 2)).toMatchObject({
      limit: LATEST_LIMIT,
    });
    expect(queryOf(mockedSensorMetrics.mock.calls[1], 2)).toMatchObject({
      $from: new Date(latest.timestamp - HOUR).toISOString(),
    });
    expect(queryOf(mockedSensorMetrics.mock.calls[1], 2).to).toBeUndefined();
  });

  it("keeps the latest reading in the history when the API reports whole seconds", async () => {
    const base = wholeSeconds(Date.now() - SECOND);
    const dataset = series(
      base - 2 * HOUR + 500,
      base + 500,
      30 * SECOND,
      TEMPERATURE
    );
    mockedSensorMetrics.mockImplementation(serveSensor(dataset) as never);

    const result = await getSensorTemperature("d1", "s1");

    const latest = newest(dataset, TEMPERATURE);
    result.map((temperature) => {
      expect(temperature.current).toBe(latest.value);
      expect(temperature.updatedAt).toBe(wholeSeconds(latest.timestamp));
      expect(temperature.history).toHaveLength(121);
      expect(lastOf(temperature.history)?.timestamp).toBe(
        wholeSeconds(latest.timestamp)
      );
    });
  });

  it("keeps the newest points of an hour denser than the page limit", async () => {
    const base = wholeSeconds(Date.now() - SECOND);
    const dataset = series(base - 2 * HOUR, base, SECOND, TEMPERATURE);
    expect(dataset).toHaveLength(2 * 3600 + 1);
    mockedSensorMetrics.mockImplementation(serveSensor(dataset) as never);

    const result = await getSensorTemperature("d1", "s1");

    const latest = newest(dataset, TEMPERATURE);
    result.map((temperature) => {
      expect(temperature.current).toBe(latest.value);
      expect(temperature.history).toHaveLength(PAGE_LIMIT);
      expect(temperature.history[0]?.timestamp).toBe(
        latest.timestamp - (PAGE_LIMIT - 1) * SECOND
      );
      expect(lastOf(temperature.history)?.timestamp).toBe(latest.timestamp);
    });
    expect(mockedSensorMetrics).toHaveBeenCalledTimes(2);
  });

  it("returns an empty state for a sensor without readings", async () => {
    mockedSensorMetrics.mockImplementation(serveSensor([]) as never);

    const result = await getSensorTemperature("d1", "s1");

    result.map((temperature) => {
      expect(temperature).toEqual({
        current: null,
        updatedAt: null,
        history: [],
      });
    });
  });

  it("returns the problem detail of a failed request", async () => {
    mockedSensorMetrics.mockImplementation((() => serverError()) as never);

    const result = await getSensorTemperature("d1", "s1");

    expect(result.isErr).toBe(true);
    result.inspectErr((err) => expect(err).toBe("boom"));
  });

  it("puts the newest reading on each sensor card", async () => {
    const base = wholeSeconds(Date.now() - SECOND);
    const dataset = series(base - 20 * HOUR, base, 30 * SECOND, TEMPERATURE);
    mockedSensorMetrics.mockImplementation(serveSensor(dataset) as never);
    serveTwoSensors();

    const result = await getSensorsWithTemperatures("d1");

    const expected = newest(dataset, TEMPERATURE).value;
    result.map((sensors) => {
      expect(sensors.map((sensor) => sensor.temperature)).toEqual([
        expected,
        expected,
      ]);
    });
  });

  it("puts the last reading of long offline sensors on each card", async () => {
    const base = wholeSeconds(Date.now() - SECOND);
    const dataset = series(
      base - 4 * DAY,
      base - 3 * DAY,
      30 * SECOND,
      TEMPERATURE
    );
    mockedSensorMetrics.mockImplementation(serveSensor(dataset) as never);
    serveTwoSensors();

    const result = await getSensorsWithTemperatures("d1");

    const expected = newest(dataset, TEMPERATURE).value;
    result.map((sensors) => {
      expect(sensors.map((sensor) => sensor.temperature)).toEqual([
        expected,
        expected,
      ]);
    });
  });
});
