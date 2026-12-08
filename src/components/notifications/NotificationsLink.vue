<template>
  <router-link
    v-if="variant === 'sidebar'"
    :to="route.notifications()"
    class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-ink-300 hover:bg-ink-800 hover:text-white transition-all duration-150 touch-target group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
    active-class="!bg-brand-500/15 !text-brand-300 font-medium"
    :aria-label="unreadLabel"
  >
    <span class="relative flex size-5 items-center justify-center transition-transform group-hover:scale-110">
      <IconBell class="size-5" />
      <span
        v-if="notificationsStore.hasUnread"
        class="absolute -right-1 -top-1 size-2.5 rounded-full bg-red-500 ring-2 ring-ink-900"
        aria-hidden="true"
      />
    </span>
    <span class="text-base">
      Уведомления
    </span>
  </router-link>

  <router-link
    v-else-if="variant === 'header'"
    :to="route.notifications()"
    class="flex items-center justify-center p-2 rounded-lg text-ink-300 hover:bg-ink-800 hover:text-white transition-colors touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
    active-class="!bg-brand-500/15 !text-brand-300"
    :aria-label="headerLabel"
  >
    <span class="relative flex size-6 items-center justify-center">
      <IconBell class="size-6" />
      <span
        v-if="notificationsStore.hasUnread"
        class="absolute -right-1.5 -top-1 size-2.5 rounded-full bg-red-500 ring-2 ring-ink-900"
        aria-hidden="true"
      />
    </span>
  </router-link>
</template>

<script setup lang="ts">
import { computed } from "vue";
import IconBell from "@/components/icons/IconBell.vue";
import { route } from "@/constants/routes";
import { useNotificationsStore } from "@/stores/notificationsStore";

withDefaults(
  defineProps<{
    variant?: "sidebar" | "header";
  }>(),
  { variant: "sidebar" }
);

const notificationsStore = useNotificationsStore();

const unreadLabel = computed(() =>
  notificationsStore.hasUnread ? "Уведомления, есть непрочитанные" : undefined
);

const headerLabel = computed(() => unreadLabel.value ?? "Уведомления");
</script>
