<template>
  <div class="mb-6">
    <RouterLink
      :to="route.dashboard()"
      class="text-sm text-ink-500 hover:text-ink-700 mb-3 inline-flex items-center gap-1 touch-target transition-colors"
    >
      <IconArrowToLeft class="size-4" />
      Назад
    </RouterLink>
    <div class="flex flex-wrap justify-between items-center gap-3">
      <div>
        <h1 class="text-2xl sm:text-3xl font-bold text-ink-900 tracking-tight">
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
import IconArrowToLeft from "@/components/icons/IconArrowToLeft.vue";
import DeviceStatusLine from "@/components/devices/DeviceStatusLine.vue";
import type { DeviceStatus } from "@/stores/devicesStore";
import { route } from "@/constants/routes";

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
</script>
