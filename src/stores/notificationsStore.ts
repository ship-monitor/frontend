import { defineStore } from "pinia";
import { getUnreadNotificationsCount, markNotificationsRead } from "@/data";
import { Result, Unit } from "true-myth";

export const useNotificationsStore = defineStore("notifications-store", {
  state: () => ({
    unreadCount: 0,
    unreadLoaded: false,
    readIds: [] as string[],
  }),
  getters: {
    hasUnread: (state) => state.unreadCount > 0,
    isRead: (state) => (id: string) => state.readIds.includes(id),
  },
  actions: {
    async loadUnreadCount() {
      const result = await getUnreadNotificationsCount();
      if (result.isOk) {
        this.unreadCount = result.value;
        this.unreadLoaded = true;
      }
      return result;
    },

    async markRead(ids: string[]): Promise<Result<Unit, string>> {
      const fresh = ids.filter((id) => !this.readIds.includes(id));
      if (fresh.length === 0) return Result.ok(Unit);

      this.readIds = [...this.readIds, ...fresh];
      this.shiftUnreadCount(-fresh.length);

      const result = await markNotificationsRead(fresh);
      if (result.isErr) {
        const failed = new Set(fresh);
        this.readIds = this.readIds.filter((id) => !failed.has(id));
        this.shiftUnreadCount(fresh.length);
        return result;
      }

      void this.loadUnreadCount();
      return result;
    },

    shiftUnreadCount(delta: number) {
      if (!this.unreadLoaded) return;
      this.unreadCount = Math.max(0, this.unreadCount + delta);
    },

    reset() {
      this.unreadCount = 0;
      this.unreadLoaded = false;
      this.readIds = [];
    },
  },
});
