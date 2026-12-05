import { computed, ref, watch, type ComputedRef } from "vue";
import { getDeviceNotifications, type DeviceNotification } from "@/data";
import { notificationItem } from "@/utils/notifications";

const LIMIT = 5;
const PAGE_SIZE = 100;
const MAX_PAGES = 3;

const byNewest = (a: DeviceNotification, b: DeviceNotification): number =>
  b.occurredAt - a.occurredAt || a.id.localeCompare(b.id);

export function useSensorNotifications(
  deviceId: ComputedRef<string>,
  sensorId: ComputedRef<string>,
  sensorName: ComputedRef<string>
) {
  const raw = ref<DeviceNotification[]>([]);
  const loading = ref(true);
  const loadError = ref("");

  let generation = 0;

  async function load() {
    const current = ++generation;
    const device = deviceId.value;
    const sensor = sensorId.value;
    loading.value = true;
    loadError.value = "";
    raw.value = [];

    if (!device || !sensor) {
      loadError.value = "Некорректный идентификатор устройства";
      loading.value = false;
      return;
    }

    const found: DeviceNotification[] = [];
    let cursor: string | undefined;

    for (let page = 0; page < MAX_PAGES && found.length < LIMIT; page++) {
      const result = await getDeviceNotifications(device, cursor, PAGE_SIZE);
      if (current !== generation) return;
      if (result.isErr) {
        loadError.value = found.length === 0 ? result.error : "";
        break;
      }
      found.push(
        ...result.value.items.filter((item) => item.sensorId === sensor)
      );
      if (!result.value.hasMore) break;
      cursor = result.value.nextCursor ?? undefined;
    }
    if (current !== generation) return;

    raw.value = found.sort(byNewest).slice(0, LIMIT);
    loading.value = false;
  }

  const items = computed(() =>
    raw.value.map((item) =>
      notificationItem(item, "", sensorName.value || null)
    )
  );

  watch([deviceId, sensorId], () => {
    void load();
  });

  return { items, loading, loadError, reload: load };
}
