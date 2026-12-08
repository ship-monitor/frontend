<template>
  <div class="mb-6">
    <RouterLink
      :to="backTo"
      class="group text-sm text-ink-500 hover:text-ink-700 mb-3 inline-flex items-center gap-1 touch-target transition-colors"
    >
      <span
        class="relative -ml-1 flex items-center transition-transform duration-200 ease-out group-hover:-translate-x-1"
      >
        <svg
          class="absolute top-1/2 left-1.5 h-4 w-4 -translate-y-1/2 origin-left scale-x-0 transition-transform duration-200 ease-out group-hover:scale-x-100"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M1 12H15" />
        </svg>
        <IconChevronLeft class="size-4" />
      </span>
      Назад
    </RouterLink>
    <div class="flex flex-wrap justify-between items-center gap-3">
      <div>
        <h1
          class="text-2xl sm:text-3xl font-bold tracking-tight"
          :class="down ? 'text-red-600' : 'text-ink-900'"
        >
          {{ name }}
        </h1>
      </div>
      <div class="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
        <DeviceStatusLine
          :status="deviceStatus"
          :battery-level="batteryLevel"
          :power-connected="powerConnected"
          :updated-at="infoUpdatedAt"
        />
        <slot name="actions" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import IconChevronLeft from "@/components/icons/IconChevronLeft.vue";
import DeviceStatusLine from "@/components/devices/DeviceStatusLine.vue";
import type { DeviceStatus } from "@/stores/devicesStore";
import { route } from "@/constants/routes";
import { useBackTo } from "@/composables/useBackTo";
import { formatDate } from "@/utils/datetime";

const props = defineProps<{
  name: string;
  deviceId: string;
  isConnected: boolean;
  statusUnknown?: boolean;
  lastSeen?: number | null;
  batteryLevel?: number | null;
  batteryUpdatedAt?: number | null;
  powerConnected?: boolean | null;
}>();

const backTo = useBackTo(() => route.dashboard());

const deviceStatus = computed<DeviceStatus>(() =>
  props.statusUnknown
    ? "unknown"
    : props.isConnected
      ? "online"
      : "offline"
);

const infoUpdatedAt = computed(() => {
  const times = [
    deviceStatus.value === "offline" ? (props.lastSeen ?? null) : null,
    props.powerConnected === false ? (props.batteryUpdatedAt ?? null) : null,
  ].filter((time): time is number => time !== null);

  return times.length > 0 ? Math.max(...times) : null;
});

const down = computed(() => ["offline", "error"].includes(deviceStatus.value));

const updatedAt = computed(() => {
  if (!down.value) return null;

  const times = [props.lastSeen ?? null, props.batteryUpdatedAt ?? null].filter(
    (time): time is number => time !== null
  );

  return times.length > 0 ? Math.max(...times) : null;
});
</script>
