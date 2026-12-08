import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/api", () => ({
  getDevices: vi.fn(),
  connectDevice: vi.fn(),
  getSensors: vi.fn(),
  getDeviceOnlineStatus: vi.fn(),
}));

import {
  getDevices,
  connectDevice,
  getSensors,
  getDeviceOnlineStatus as getOnlineStatusOp,
} from "@/api";
import {
  getUserDevices,
  addDevice,
  getDeviceSensors,
  getDeviceOnlineStatus,
} from "@/data";

const mockedGetDevices = vi.mocked(getDevices);
const mockedConnectDevice = vi.mocked(connectDevice);
const mockedGetSensors = vi.mocked(getSensors);
const mockedGetOnlineStatus = vi.mocked(getOnlineStatusOp);

const response = (status: number, data: unknown) => ({
  status,
  data,
  headers: new Headers(),
});

describe("data layer on generated client", () => {
  beforeEach(() => {
    mockedGetDevices.mockReset();
    mockedConnectDevice.mockReset();
    mockedGetSensors.mockReset();
    mockedGetOnlineStatus.mockReset();
  });

  it("returns Ok with devices from the v2 envelope", async () => {
    mockedGetDevices.mockResolvedValue(
      response(200, {
        devices: [{ id: "d1", name: "Fridge", ownerId: "u1" }],
      }) as never
    );

    const result = await getUserDevices();
    expect(result.isOk).toBe(true);
    result.map((value) =>
      expect(value).toEqual([{ id: "d1", name: "Fridge", ownerId: "u1" }])
    );
  });

  it("collects devices from all pages", async () => {
    const fullPage = Array.from({ length: 50 }, (_, i) => ({
      id: `d${i}`,
      name: `N${i}`,
      ownerId: "u1",
    }));
    mockedGetDevices
      .mockResolvedValueOnce(response(200, { devices: fullPage }) as never)
      .mockResolvedValueOnce(
        response(200, { devices: [{ id: "last", name: "Last", ownerId: "u1" }] }) as never
      );

    const result = await getUserDevices();
    expect(result.isOk).toBe(true);
    result.map((value) => expect(value).toHaveLength(51));
    expect(mockedGetDevices).toHaveBeenCalledTimes(2);
    expect(mockedGetDevices.mock.calls[1]?.[0]).toEqual({ page: 1, pageSize: 50 });
  });

  it("returns Err with problem details for non-2xx statuses", async () => {
    mockedGetDevices.mockResolvedValue(
      response(500, { type: "error", title: "Error", status: 500, detail: "server exploded" }) as never
    );

    const result = await getUserDevices();
    expect(result.isErr).toBe(true);
    result.inspectErr((err) => expect(err).toBe("server exploded"));
  });

  it("falls back to the problem title without detail", async () => {
    mockedGetDevices.mockResolvedValue(
      response(500, { type: "error", title: "server exploded", status: 500 }) as never
    );

    const result = await getUserDevices();
    expect(result.isErr).toBe(true);
    result.inspectErr((err) => expect(err).toBe("server exploded"));
  });

  it("returns Err with fallback for non-2xx without a problem body", async () => {
    mockedGetDevices.mockResolvedValue(response(503, null) as never);

    const result = await getUserDevices();
    expect(result.isErr).toBe(true);
    result.inspectErr((err) =>
      expect(err).toBe("Не удалось загрузить устройства")
    );
  });

  it("returns Err for malformed payloads missing the expected key", async () => {
    mockedGetDevices.mockResolvedValue(response(200, { unexpected: 1 }) as never);

    const result = await getUserDevices();
    expect(result.isErr).toBe(true);
    result.inspectErr((err) => expect(err).toContain("devices"));
  });

  it("converts transport failures into Err instead of throwing", async () => {
    mockedGetDevices.mockRejectedValue(new Error("network down") as never);

    const result = await getUserDevices();
    expect(result.isErr).toBe(true);
  });

  it("addDevice resolves Ok for 202 and maps 409 to a dedicated error", async () => {
    mockedConnectDevice.mockResolvedValue(response(202, undefined) as never);
    const ok = await addDevice("d1", "key");
    expect(ok.isOk).toBe(true);

    mockedConnectDevice.mockResolvedValue(response(409, undefined) as never);
    const conflict = await addDevice("d1", "key");
    expect(conflict.isErr).toBe(true);
    conflict.inspectErr((err) => expect(err).toBe("Устройство уже подключено"));

    mockedConnectDevice.mockResolvedValue(
      response(400, { type: "error", title: "Error", status: 400, detail: "bad key" }) as never
    );
    const bad = await addDevice("d1", "key");
    expect(bad.isErr).toBe(true);
    bad.inspectErr((err) => expect(err).toBe("bad key"));
  });
});

describe("sensors", () => {
  it("getDeviceSensors maps the v2 envelope", async () => {
    mockedGetSensors.mockResolvedValue(
      response(200, {
        sensors: [
          {
            id: "temp-1",
            name: "Температура камеры",
            deviceId: "d1",
            displayName: "Морозилка",
          },
        ],
      }) as never
    );

    const result = await getDeviceSensors("d1");
    expect(result.isOk).toBe(true);
    result.map((list) =>
      expect(list).toEqual([
        {
          id: "temp-1",
          name: "Температура камеры",
          deviceId: "d1",
          displayName: "Морозилка",
        },
      ])
    );
  });

  it("getDeviceSensors returns Err on problem response", async () => {
    mockedGetSensors.mockResolvedValue(
      response(404, { type: "error", title: "Not found", status: 404, detail: "no device" }) as never
    );

    const result = await getDeviceSensors("d1");
    expect(result.isErr).toBe(true);
    result.inspectErr((err) => expect(err).toBe("no device"));
  });
});

describe("online status", () => {
  it("getDeviceOnlineStatus maps the v2 envelope", async () => {
    mockedGetOnlineStatus.mockResolvedValue(
      response(200, { online: true, lastSeen: "2026-12-08T18:16:44Z" }) as never
    );

    const result = await getDeviceOnlineStatus("d1");
    expect(result.isOk).toBe(true);
    result.map((status) =>
      expect(status).toEqual({
        online: true,
        lastSeen: Date.parse("2026-12-08T18:16:44Z"),
      })
    );
  });

  it("getDeviceOnlineStatus reads a missing heartbeat record as offline", async () => {
    mockedGetOnlineStatus.mockResolvedValue(response(204, "") as never);

    const result = await getDeviceOnlineStatus("d1");
    expect(result.isOk).toBe(true);
    result.map((status) =>
      expect(status).toEqual({ online: false, lastSeen: null })
    );
  });

  it("getDeviceOnlineStatus returns Err on problem response", async () => {
    mockedGetOnlineStatus.mockResolvedValue(
      response(404, {
        type: "error",
        title: "Not found",
        status: 404,
        detail: "no device",
      }) as never
    );

    const result = await getDeviceOnlineStatus("d1");
    expect(result.isErr).toBe(true);
    result.inspectErr((err) => expect(err).toBe("no device"));
  });
});
