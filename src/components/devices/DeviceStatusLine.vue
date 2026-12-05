<template>
  <AppTooltip
    v-if="visible"
    placement="right"
    :disabled="updatedAt === null"
    class="max-w-full"
  >
    <span class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
      <span
        v-if="down"
        class="inline-flex items-center gap-1.5"
        role="status"
      >
        <span class="w-1.5 h-1.5 rounded-full bg-red-400" />
        {{ statusLabel }}
      </span>

      <span
        v-if="onBattery"
        class="inline-flex items-center gap-1"
        :class="{ 'text-red-600': lowBattery }"
      >
        <icon-battery class="size-3.5" />
        <template v-if="batteryLevel !== null">
          {{ Math.round(batteryLevel ?? 0) }}%
        </template>
      </span>

      <span
        v-if="updatedAt !== null"
        class="sr-only"
      >Информация от {{ infoTime() }}</span>
    </span>

    <template
      v-if="updatedAt !== null"
      #content
    >
      <span class="block">информация от</span>
      <span class="block tabular-nums">{{ infoTime() }}</span>
    </template>
  </AppTooltip>
</template>

<script setup lang="ts">
import { computed } from "vue";
import AppTooltip from "@/components/ui/AppTooltip.vue";
import IconBattery from "@/components/icons/IconBattery.vue";
import { LOW_BATTERY_LEVEL } from "@/constants/battery";
import type { DeviceStatus } from "@/stores/devicesStore";
import { formatInfoTime } from "@/utils/datetime";

const props = withDefaults(
  defineProps<{
    status: DeviceStatus;
    batteryLevel?: number | null;
    powerConnected?: boolean | null;
    updatedAt?: number | null;
  }>(),
  { batteryLevel: null, powerConnected: null, updatedAt: null }
);

const down = computed(
  () => props.status === "offline" || props.status === "error"
);
const onBattery = computed(() => props.powerConnected === false);
const visible = computed(() => down.value || onBattery.value);

const lowBattery = computed(
  () =>
    props.batteryLevel !== null &&
    Math.round(props.batteryLevel ?? 0) < LOW_BATTERY_LEVEL
);

const statusLabel = computed(() =>
  props.status === "error" ? "Ошибка связи" : "Не в сети"
);

function infoTime(): string {
  return props.updatedAt === null ? "" : formatInfoTime(props.updatedAt);
}
</script>
