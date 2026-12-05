<template>
  <div class="flex flex-col">
    <div class="flex items-center gap-x-3">
      <h3
        class="min-w-0 font-semibold text-sm sm:text-base truncate"
        :class="down ? 'text-red-600' : 'text-ink-900'"
      >
        {{ device.name }}
      </h3>

      <RouterLink
        :to="route.deviceDetails(device.id)"
        class="-my-2.5 -mx-2.5 flex size-11 shrink-0 items-center justify-center rounded-full text-ink-900 transition-colors hover:bg-ink-100 active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
        :aria-label="`Страница устройства ${device.name}`"
      >
        <span
          class="flex size-6 items-center justify-center rounded-full border border-current"
        >
          <IconChevronRight class="size-4" />
        </span>
      </RouterLink>

      <DeviceStatusLine
        :status="device.status"
        :battery-level="device.batteryLevel"
        :power-connected="device.powerConnected"
        :updated-at="infoUpdatedAt"
      />
    </div>

    <button
      v-if="sensorsToggleVisible"
      type="button"
      class="self-start inline-flex items-center gap-1 text-sm text-ink-500 transition-colors hover:text-ink-700 touch-target"
      :aria-expanded="expanded"
      :aria-label="expanded ? 'Свернуть датчики' : 'Развернуть датчики'"
      @click="expanded = !expanded"
    >
      {{ expanded ? "свернуть" : "развернуть" }}
      <svg
        class="size-4 transition-transform duration-200"
        :class="expanded ? '' : 'rotate-180'"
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

    <div
      v-if="expanded"
      class="animate-fade-in"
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
import IconChevronRight from "@/components/icons/IconChevronRight.vue";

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

const infoUpdatedAt = computed(() => {
  const times = [
    down.value ? props.device.lastSeen : null,
    onBattery.value ? props.device.batteryUpdatedAt : null,
  ].filter((time): time is number => time !== null);

  return times.length > 0 ? Math.max(...times) : null;
});
</script>
