<template>
  <section class="app-card p-6">
    <div class="flex items-center">
      <h2 class="text-lg font-bold text-ink-900">
        <router-link
          v-if="items.length > 0"
          :to="linkTo"
          class="group -my-2.5 -mx-2.5 flex items-center gap-x-3 rounded-full px-2.5 py-2.5 underline-offset-2 hover:underline active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
        >
          Уведомления
          <span
            class="-my-2.5 -mx-2.5 flex size-11 shrink-0 items-center justify-center"
          >
            <span
              class="relative flex items-center transition-transform duration-200 ease-out group-hover:translate-x-1"
            >
              <svg
                class="absolute top-1/2 right-1.5 h-4 w-4 -translate-y-1/2 origin-right scale-x-0 transition-transform duration-200 ease-out group-hover:scale-x-100"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                aria-hidden="true"
              >
                <path d="M23 12H9" />
              </svg>
              <IconChevronRight
                class="size-4"
                aria-hidden="true"
              />
            </span>
          </span>
        </router-link>
        <template v-else>
          Уведомления
        </template>
      </h2>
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
        class="flex items-center gap-4 rounded-2xl border border-ink-200 p-3"
      >
        <div class="skeleton size-10 shrink-0" />
        <div class="min-w-0 flex-1">
          <div class="skeleton mb-3 h-4 w-44 max-w-full" />
          <div class="skeleton h-3 w-28" />
        </div>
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

    <template v-else>
      <NotificationsList
        class="mt-4"
        :items="items"
        heading="h3"
        :is-interactive="hasSensor"
        @select="openSensor"
      />
      <div
        v-if="canShowMore || loadMoreError"
        class="mt-5 flex flex-col items-center gap-2"
      >
        <AppButton
          v-if="canShowMore"
          variant="secondary"
          :disabled="loadingMore"
          @click="emit('showMore')"
        >
          {{ loadingMore ? "Загрузка..." : "Показать ещё" }}
        </AppButton>
        <p
          v-if="loadMoreError"
          class="text-center text-red-600"
          role="alert"
        >
          {{ loadMoreError }}
        </p>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { useRouter, type RouteLocationRaw } from "vue-router";
import IconChevronRight from "@/components/icons/IconChevronRight.vue";
import AppButton from "@/components/ui/AppButton.vue";
import NotificationsList from "@/components/notifications/NotificationsList.vue";
import { route } from "@/constants/routes";
import type { NotificationItem } from "@/utils/notifications";

withDefaults(
  defineProps<{
    items: NotificationItem[];
    loading: boolean;
    loadError: string;
    linkTo: RouteLocationRaw;
    canShowMore?: boolean;
    loadingMore?: boolean;
    loadMoreError?: string;
  }>(),
  { canShowMore: false, loadingMore: false, loadMoreError: "" }
);

const emit = defineEmits<{ reload: []; showMore: [] }>();

const router = useRouter();

const hasSensor = (item: NotificationItem) => item.sensorId !== null;

function openSensor(item: NotificationItem) {
  if (item.sensorId === null) return;
  void router.push({
    path: route.sensorDetails(item.deviceId, item.sensorId),
  });
}
</script>
