<template>
  <div class="w-full space-y-5">
    <section
      v-for="group in groups"
      :key="group.key"
      :aria-labelledby="`${headingId}-${group.key}`"
    >
      <component
        :is="heading"
        :id="`${headingId}-${group.key}`"
        class="text-ink-500"
      >
        {{ group.label }}
      </component>
      <ul class="mt-2 space-y-3">
        <NotificationRow
          v-for="item in group.items"
          :key="item.id"
          :item="item"
          :menu="menu"
          :show-device="showDevice"
          :interactive="isInteractive(item)"
          @select="emit('select', $event)"
        />
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, useId, watch } from "vue";
import NotificationRow from "@/components/notifications/NotificationRow.vue";
import { useNotificationsStore } from "@/stores/notificationsStore";
import {
  groupNotificationsByDay,
  type NotificationItem,
} from "@/utils/notifications";

const props = withDefaults(
  defineProps<{
    items: NotificationItem[];
    showDevice?: boolean;
    menu?: boolean;
    heading?: "h2" | "h3";
    isInteractive?: (item: NotificationItem) => boolean;
  }>(),
  {
    showDevice: false,
    menu: false,
    heading: "h2",
    isInteractive: () => true,
  }
);

const emit = defineEmits<{ select: [item: NotificationItem] }>();

const store = useNotificationsStore();

const headingId = useId();

const groups = computed(() => groupNotificationsByDay(props.items));

watch(
  () => props.items,
  (items) => {
    const ids = items
      .filter((item) => !item.isRead && !store.isRead(item.id))
      .map((item) => item.id);
    if (ids.length > 0) void store.markRead(ids);
  },
  { immediate: true }
);
</script>
