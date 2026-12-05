import { describe, it, expect, vi, beforeEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { Result, Unit } from "true-myth";

vi.mock("@/data", () => ({
  getUnreadNotificationsCount: vi.fn(),
  markNotificationsRead: vi.fn(),
}));

import { getUnreadNotificationsCount, markNotificationsRead } from "@/data";
import { useNotificationsStore } from "@/stores/notificationsStore";

const mockedCount = vi.mocked(getUnreadNotificationsCount);
const mockedRead = vi.mocked(markNotificationsRead);

const marked = (): Result<Unit, string> => Result.ok(Unit);

describe("notificationsStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    mockedCount.mockResolvedValue(Result.ok(5));
    mockedRead.mockResolvedValue(marked());
  });

  it("loads the unread count", async () => {
    const store = useNotificationsStore();
    expect(store.hasUnread).toBe(false);

    await store.loadUnreadCount();

    expect(store.unreadCount).toBe(5);
    expect(store.hasUnread).toBe(true);
  });

  it("keeps the previous count when it cannot be loaded", async () => {
    const store = useNotificationsStore();
    await store.loadUnreadCount();
    mockedCount.mockResolvedValue(Result.err("Нет доступа"));

    await store.loadUnreadCount();

    expect(store.unreadCount).toBe(5);
  });

  it("marks notifications read right away and lowers the count", async () => {
    const store = useNotificationsStore();
    await store.loadUnreadCount();

    const pending = store.markRead(["n1", "n2"]);

    expect(store.isRead("n1")).toBe(true);
    expect(store.isRead("n2")).toBe(true);
    expect(store.isRead("n3")).toBe(false);
    expect(store.unreadCount).toBe(3);
    expect((await pending).isOk).toBe(true);
  });

  it("refreshes the count after marking", async () => {
    const store = useNotificationsStore();
    await store.loadUnreadCount();
    mockedCount.mockResolvedValue(Result.ok(6));

    await store.markRead(["n1"]);

    await vi.waitFor(() => expect(store.unreadCount).toBe(6));
  });

  it("requests only the notifications that are still unread", async () => {
    const store = useNotificationsStore();

    await store.markRead(["n1", "n2"]);
    await store.markRead(["n2", "n3"]);

    expect(mockedRead).toHaveBeenNthCalledWith(1, ["n1", "n2"]);
    expect(mockedRead).toHaveBeenNthCalledWith(2, ["n3"]);
  });

  it("returns notifications to unread when marking fails", async () => {
    const store = useNotificationsStore();
    await store.loadUnreadCount();
    mockedRead.mockResolvedValue(Result.err("boom"));

    const result = await store.markRead(["n1"]);

    expect(result.isErr).toBe(true);
    expect(store.isRead("n1")).toBe(false);
    expect(store.unreadCount).toBe(5);
  });

  it("does not invent a count before it is loaded", async () => {
    const store = useNotificationsStore();
    mockedRead.mockResolvedValue(Result.err("boom"));

    await store.markRead(["n1"]);

    expect(store.unreadCount).toBe(0);
    expect(store.hasUnread).toBe(false);
  });

  it("resets the state of the session", async () => {
    const store = useNotificationsStore();
    await store.loadUnreadCount();
    await store.markRead(["n1"]);

    store.reset();

    expect(store.unreadCount).toBe(0);
    expect(store.unreadLoaded).toBe(false);
    expect(store.isRead("n1")).toBe(false);
  });
});
