<template>
  <section class="app-card p-6">
    <div class="flex items-center justify-between gap-4">
      <h2 class="text-lg font-bold text-ink-900">
        Уведомления
      </h2>
      <router-link
        v-if="items.length > 0"
        :to="linkTo"
        class="-my-2.5 -mr-2.5 flex size-11 items-center justify-center rounded-full text-ink-900 transition-colors hover:bg-ink-100 active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
        aria-label="Все уведомления"
      >
        <span
          class="flex size-6 items-center justify-center rounded-full border border-current"
        >
          <IconChevronRight class="size-4" />
        </span>
      </router-link>
    </div>

    <div
      v-if="loading"
      class="mt-4 space-y-3"
      role="status"
      aria-label="Загрузка уведомлений"
    >
      <div
        v-for="i in 3"
        :key="i"
        class="flex items-center gap-3 rounded-2xl border border-ink-200 p-2.5"
      >
        <div class="skeleton size-10 shrink-0" />
        <div class="skeleton h-4 w-44 max-w-full flex-1" />
        <div class="skeleton h-3 w-12" />
      </div>
    </div>

    <div
      v-else-if="loadError"
      class="mt-4 text-center"
    >
      <p class="mb-3 text-red-600">
        {{ loadError }}
      </p>
      <AppButton
        variant="secondary"
        @click="emit('reload')"
      >
        Повторить
      </AppButton>
    </div>

    <p
      v-else-if="items.length === 0"
      class="mt-4 text-ink-500"
    >
      Уведомлений нет. Когда датчик выйдет за нормы, здесь появится оповещение.
    </p>

    <div
      v-else
      class="mt-4 space-y-5"
    >
      <section
        v-for="group in groups"
        :key="group.key"
        :aria-labelledby="`notifications-${group.key}`"
      >
        <h3
          :id="`notifications-${group.key}`"
          class="text-ink-500"
        >
          {{ group.label }}
        </h3>
        <ul class="mt-2 space-y-3">
          <NotificationRow
            v-for="item in group.items"
            :key="item.id"
            :item="item"
            variant="compact"
            :interactive="item.sensorName !== null"
            @select="openSensor"
          />
        </ul>
      </section>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRouter, type RouteLocationRaw } from "vue-router";
import IconChevronRight from "@/components/icons/IconChevronRight.vue";
import AppButton from "@/components/ui/AppButton.vue";
import NotificationRow from "@/components/notifications/NotificationRow.vue";
import { route } from "@/constants/routes";
import {
  groupNotificationsByDay,
  type NotificationItem,
} from "@/utils/notifications";

const props = defineProps<{
  items: NotificationItem[];
  loading: boolean;
  loadError: string;
  linkTo: RouteLocationRaw;
}>();

const emit = defineEmits<{ reload: [] }>();

const router = useRouter();

const groups = computed(() => groupNotificationsByDay(props.items));

function openSensor(item: NotificationItem) {
  if (item.sensorId === null) return;
  void router.push({
    path: route.sensorDetails(item.deviceId, item.sensorId),
  });
}
</script>
