<template>
  <div
    class="app-card app-card-hover overflow-hidden"
    :class="{
      'opacity-60': device.status === 'offline' || device.status === 'error',
    }"
  >
    <div class="flex items-start">
      <RouterLink
        :to="route.deviceDetails(device.id)"
        class="min-w-0 flex-1 px-4 py-4 sm:px-5 sm:pt-5 active:scale-[0.98]"
        :aria-label="linkLabel()"
      >
        <h3 class="font-semibold text-ink-900 text-sm sm:text-base truncate">
          {{ device.name }}
        </h3>

        <DeviceStatusLine
          class="mt-1.5 pb-2"
          :status="device.status"
          :battery-level="device.batteryLevel"
          :power-connected="device.powerConnected"
          :updated-at="infoUpdatedAt"
        />
      </RouterLink>

      <button
        v-if="sensorsToggleVisible"
        type="button"
        class="shrink-0 mr-2 mt-2 p-2.5 justify-items-center rounded-lg text-ink-400 hover:text-ink-700 hover:bg-ink-50 transition-colors touch-target"
        :aria-expanded="expanded"
        aria-label="Датчики"
        @click="expanded = !expanded"
      >
        <svg
          class="size-5 transition-transform duration-200"
          :class="expanded ? 'rotate-180' : ''"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>
    </div>

    <div
      v-if="expanded"
      class="px-4 pb-4 sm:px-5 sm:pb-5 pt-0 animate-fade-in"
    >
      <div
        v-if="sensorsLoading"
        class="flex flex-wrap gap-2"
      >
        <div
          v-for="i in 4"
          :key="i"
          class="skeleton h-20 rounded-xl w-[calc(50%-0.25rem)] sm:w-[calc(33.333%-0.334rem)] lg:w-[calc(20%-0.4rem)]"
        />
      </div>

      <div
        v-else-if="sensorsError"
        class="flex flex-col items-center gap-3 py-2 text-center"
      >
        <p class="text-sm text-red-600">
          Не удалось загрузить датчики
        </p>
        <AppButton
          variant="secondary"
          @click="emit('reloadSensors')"
        >
          Повторить
        </AppButton>
      </div>

      <p
        v-else-if="!sensors || sensors.length === 0"
        class="text-sm text-ink-400"
      >
        Нет подключённых датчиков
      </p>

      <SensorTiles
        v-else
        :sensors="sensors"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import type { DeviceSummary } from "@/stores/devicesStore";
import type { SensorWithTemperature } from "@/data";
import { route } from "@/constants/routes";
import DeviceStatusLine from "@/components/devices/DeviceStatusLine.vue";
import SensorTiles from "@/components/devices/SensorTiles.vue";
import AppButton from "@/components/ui/AppButton.vue";
import { formatInfoTime } from "@/utils/datetime";

const props = defineProps<{
  device: DeviceSummary;
  sensors?: SensorWithTemperature[];
  sensorsLoading?: boolean;
}>();

const emit = defineEmits<{ reloadSensors: [] }>();

const expanded = ref(false);

const sensorsError = computed(
  () => !props.sensorsLoading && props.sensors === undefined
);

const sensorsToggleVisible = computed(
  () => props.sensorsLoading || (props.sensors?.length ?? 0) > 0
);

const down = computed(
  () => props.device.status === "offline" || props.device.status === "error"
);

const onBattery = computed(() => props.device.powerConnected === false);

const statusLabel = computed(() => {
  switch (props.device.status) {
    case "online":
      return "В сети";
    case "offline":
      return "Не в сети";
    case "error":
      return "Ошибка связи";
    default:
      return "Статус неизвестен";
  }
});

const infoUpdatedAt = computed(() => {
  const times = [
    down.value ? props.device.lastSeen : null,
    onBattery.value ? props.device.batteryUpdatedAt : null,
  ].filter((time): time is number => time !== null);

  return times.length > 0 ? Math.max(...times) : null;
});

function linkLabel(): string {
  const parts = [`Устройство ${props.device.name}`, statusLabel.value];

  if (onBattery.value && props.device.batteryLevel !== null) {
    parts.push(`батарея ${Math.round(props.device.batteryLevel)}%`);
  }
  if (infoUpdatedAt.value !== null) {
    parts.push(`информация от ${formatInfoTime(infoUpdatedAt.value)}`);
  }

  return parts.join(", ");
}
</script>
