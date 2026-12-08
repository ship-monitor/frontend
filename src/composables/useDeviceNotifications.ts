import { computed, ref, watch, type ComputedRef } from "vue";
import {
  getDeviceNotifications,
  type DeviceNotification,
  type NotificationPage,
} from "@/data";
import { notificationItem } from "@/utils/notifications";

export type SensorNameSource = { id: string; displayName: string };

const VISIBLE_STEP = 5;

export function useDeviceNotifications(
  deviceId: ComputedRef<string>,
  sensors: ComputedRef<SensorNameSource[]>
) {
  const raw = ref<DeviceNotification[]>([]);
  const loading = ref(true);
  const loadError = ref("");
  const hasMore = ref(false);
  const loadingMore = ref(false);
  const loadMoreError = ref("");
  const visibleCount = ref(VISIBLE_STEP);

  let generation = 0;
  let cursor: string | null = null;

  const items = computed(() => {
    const names = new Map(
      sensors.value.map((sensor) => [sensor.id, sensor.displayName])
    );
    return raw.value.map((item) =>
      notificationItem(
        item,
        "",
        item.sensorId !== null ? (names.get(item.sensorId) ?? null) : null
      )
    );
  });

  const visible = computed(() => items.value.slice(0, visibleCount.value));
  const hasHidden = computed(() => items.value.length > visibleCount.value);
  const canShowMore = computed(() => hasHidden.value || hasMore.value);

  function append(page: NotificationPage) {
    const known = new Set(raw.value.map((item) => item.id));
    raw.value = [
      ...raw.value,
      ...page.items.filter((item) => !known.has(item.id)),
    ];
    cursor = page.hasMore ? page.nextCursor : null;
    hasMore.value = page.hasMore && page.nextCursor !== null;
  }

  async function load() {
    const current = ++generation;
    const id = deviceId.value;
    loading.value = true;
    loadError.value = "";
    loadingMore.value = false;
    loadMoreError.value = "";
    raw.value = [];
    cursor = null;
    hasMore.value = false;
    visibleCount.value = VISIBLE_STEP;

    if (!id) {
      loadError.value = "Некорректный идентификатор устройства";
      loading.value = false;
      return;
    }

    const result = await getDeviceNotifications(id);
    if (current !== generation) return;
    result
      .map(append)
      .inspectErr((err) => {
        loadError.value = err;
      })
      .unwrapOr(undefined);
    loading.value = false;
  }

  async function loadMore() {
    if (loading.value || loadingMore.value || !hasMore.value) return;

    const current = generation;
    const id = deviceId.value;
    const next = cursor;
    if (next === null) return;

    loadingMore.value = true;
    loadMoreError.value = "";

    const result = await getDeviceNotifications(id, next);
    if (current !== generation) return;
    result
      .map(append)
      .inspectErr((err) => {
        loadMoreError.value = err;
      })
      .unwrapOr(undefined);
    loadingMore.value = false;
  }

  async function showMore() {
    if (hasHidden.value) {
      visibleCount.value += VISIBLE_STEP;
      return;
    }
    await loadMore();
    if (hasHidden.value) visibleCount.value += VISIBLE_STEP;
  }

  watch(deviceId, () => {
    void load();
  });

  return {
    items,
    visible,
    loading,
    loadError,
    hasMore,
    loadingMore,
    loadMoreError,
    canShowMore,
    reload: load,
    showMore,
  };
}
