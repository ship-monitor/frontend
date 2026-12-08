<template>
  <div class="space-y-5 sm:space-y-6 animate-fade-in">
    <div
      v-if="loading"
      class="space-y-6"
    >
      <div class="h-8 w-48 bg-ink-100 rounded-lg animate-pulse" />
      <div class="app-card p-6 space-y-4">
        <div class="h-12 w-32 bg-ink-100 rounded-lg animate-pulse" />
        <div class="h-55 bg-ink-100 rounded-xl animate-pulse" />
      </div>
    </div>

    <div
      v-else-if="loadError"
      class="app-card p-8 text-center"
    >
      <p class="text-lg font-semibold text-ink-900 mb-1">
        {{ loadError }}
      </p>
      <p class="text-sm text-ink-500 mb-4">
        Проверьте соединение и повторите
      </p>
      <button
        class="px-5 py-2.5 bg-brand-600 text-white rounded-xl hover:bg-brand-700 transition-colors text-sm font-semibold active:translate-y-px"
        @click="reload"
      >
        Повторить
      </button>
    </div>

    <template v-else>
      <div class="mb-2">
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
          {{ backLabel }}
        </RouterLink>
        <div class="flex flex-wrap justify-between items-center gap-3">
          <h1
            class="text-2xl sm:text-3xl font-bold text-ink-900 tracking-tight"
          >
            {{ sensor?.displayName || "Датчик" }}
          </h1>
          <div class="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
            <DeviceStatusLine
              status="online"
              :battery-level="metrics.batteryLevel"
              :power-connected="metrics.powerConnected"
              :updated-at="metrics.batteryUpdatedAt"
            />
            <AppButton
              variant="primary"
              @click="firmwareOpen = true"
            >
              Прошивка
            </AppButton>
          </div>
        </div>
      </div>
<div class="app-card p-6">
        <h2 class="text-lg font-bold text-ink-900 mb-6">
          Настройки датчика
        </h2>

        <div class="space-y-6">
          <div>
            <label
              class="block text-sm font-medium text-ink-700 mb-1.5"
              for="sensor-name"
            >
              Название датчика
            </label>
            <AppInput
              id="sensor-name"
              v-model="localName"
              type="text"
              placeholder="Введите новое название"
              class="w-full"
            />
          </div>

          <div
            v-if="nameDirty"
            class="flex justify-end gap-3 pt-4 border-t border-ink-100"
          >
            <AppButton
              variant="secondary"
              @click="resetName"
            >
              Отмена
            </AppButton>
            <AppButton
              variant="primary"
              :disabled="saving"
              @click="onSaveName"
            >
              {{ saving ? "Сохранение..." : "Сохранить" }}
            </AppButton>
          </div>

          <p
            v-if="saveError"
            role="alert"
            class="text-sm text-red-600 text-right"
          >
            {{ saveError }}
          </p>
        </div>
      </div>
      <div class="app-card p-6">
        <div class="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h2 class="text-lg font-bold text-ink-900">
              Температура
              <span class="text-xs font-normal text-ink-400">за последний час</span>
            </h2>
            <p
              v-if="deviceOffline && temperature.updatedAt !== null"
              class="text-sm text-ink-500 mt-1"
            >
              Обновлено: {{ formatInfoTime(temperature.updatedAt) }}
            </p>
          </div>
          <span
            v-if="temperature.current !== null"
            class="text-4xl sm:text-5xl font-bold text-ink-900 tabular-nums"
          >{{ temperature.current.toFixed(1) }}°C</span>
        </div>

        <div
          v-if="temperatureError"
          class="flex flex-col items-center gap-3 py-10 text-center"
        >
          <p class="text-sm text-red-600">
            {{ temperatureError }}
          </p>
          <button
            class="px-4 py-2 bg-brand-600 text-white rounded-xl hover:bg-brand-700 transition-colors text-sm font-semibold active:translate-y-px"
            @click="reloadTemperature"
          >
            Загрузить снова
          </button>
        </div>

        <div
          v-else-if="temperature.current === null"
          class="flex flex-col items-center gap-2 py-10 text-center"
        >
          <p class="text-sm text-ink-500">
            Датчик ещё не отправил данные о температуре.
          </p>
          <p class="text-xs text-ink-400">
            Показания появляются в течение минуты после подключения датчика.
          </p>
        </div>

        <TemperatureChart
          v-else
          :history="chartHistory"
        />
      </div>

      

      <SensorNotificationsCard
        :device-id="deviceId"
        :sensor-id="sensorId"
        :sensor-name="sensor?.displayName ?? ''"
      />

      <FirmwareModal
        :open="firmwareOpen"
        :firmware="sensor?.firmware"
        title="Прошивка датчика"
        empty-text="Датчик не передал данные о прошивке."
        @close="firmwareOpen = false"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import IconChevronLeft from "@/components/icons/IconChevronLeft.vue";
import DeviceStatusLine from "@/components/devices/DeviceStatusLine.vue";
import TemperatureChart from "@/components/devices/TemperatureChart.vue";
import FirmwareModal from "@/components/devices/FirmwareModal.vue";
import AppInput from "@/components/ui/AppInput.vue";
import AppButton from "@/components/ui/AppButton.vue";
import SensorNotificationsCard from "@/components/notifications/SensorNotificationsCard.vue";
import { route } from "@/constants/routes";
import { useBackTo } from "@/composables/useBackTo";
import { useSensorDetails } from "@/composables/useSensorDetails";
import { formatInfoTime } from "@/utils/datetime";

const routeParams = useRoute();

const deviceId = computed(() => {
  const id = routeParams.params.deviceId;
  return typeof id === "string" ? id : "";
});

const sensorId = computed(() => {
  const id = routeParams.params.sensorId;
  return typeof id === "string" ? id : "";
});

const {
  loading,
  loadError,
  reload,
  sensor,
  temperature,
  temperatureError,
  reloadTemperature,
  metrics,
  deviceOffline,
  saving,
  saveError,
  saveSensorName,
} = useSensorDetails(deviceId, sensorId);

const devicePage = computed(() => route.deviceDetails(deviceId.value));

const backTo = useBackTo(() => devicePage.value);

const backLabel = computed(() =>
  sensor.value?.displayName && backTo.value === devicePage.value
    ? "К устройству"
    : "Назад"
);

const firmwareOpen = ref(false);

const localName = ref("");

watch(
  () => sensor.value?.displayName,
  (name) => {
    localName.value = name ?? "";
  },
  { immediate: true }
);

const resetName = () => {
  localName.value = sensor.value?.displayName ?? "";
};

const nameDirty = computed(
  () => localName.value.trim() !== (sensor.value?.displayName ?? "").trim()
);

const onSaveName = () => {
  void saveSensorName(localName.value);
};

const CHART_WINDOW_MS = 60 * 60 * 1000;

const chartHistory = computed(() => {
  const history = temperature.value.history;
  if (history.length === 0) return [];
  const cutoff = history[history.length - 1]!.timestamp - CHART_WINDOW_MS;
  return history
    .filter((point) => point.timestamp >= cutoff)
    .map((point) => ({
      time: new Date(point.timestamp).toLocaleTimeString("ru"),
      value: point.value,
      timestamp: point.timestamp,
    }));
});
</script>
