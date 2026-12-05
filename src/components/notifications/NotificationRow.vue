<template>
  <li
    class="group transition-colors"
    :class="[
      variant === 'plain'
        ? 'rounded-xl'
        : 'rounded-2xl border border-ink-200 bg-white',
      interactive
        ? variant === 'plain'
          ? 'hover:bg-ink-50 active:bg-ink-100'
          : 'hover:border-ink-300 hover:bg-ink-50'
        : '',
    ]"
  >
    <div
      class="flex items-center"
      :class="
        variant === 'card'
          ? 'gap-4 p-3'
          : variant === 'compact'
            ? 'gap-3 p-2.5'
            : 'gap-3 px-4 py-2.5'
      "
    >
      <component
        :is="interactive ? 'button' : 'div'"
        v-bind="interactive ? { type: 'button' } : {}"
        class="flex min-w-0 flex-1 items-center gap-3 text-left active:translate-y-px"
        @click="onSelect"
      >
        <span
          class="flex size-10 shrink-0 items-center justify-center rounded-full border-2"
          :class="ringClass"
          aria-hidden="true"
        >
          <IconAlert class="size-6" />
        </span>

        <span class="min-w-0 flex-1">
          <span class="block truncate font-semibold text-ink-900">
            <span class="sr-only"> {{ severityName(item.severity) }}. </span>
            {{ item.title }}
            <template v-if="variant === 'compact' && place">
              <span class="font-normal text-ink-500"> · {{ place }}</span>
            </template>
          </span>

          <span
            v-if="variant !== 'compact'"
            class="block text-ink-500"
          >
            <template v-if="place">
              {{ place }}
              <template v-if="item.value"> · </template>
            </template>
            <span
              v-if="item.value"
              class="font-semibold"
              :class="valueClass"
            >{{ item.value }}</span>
          </span>
        </span>
      </component>

      <div class="flex shrink-0 flex-col items-end self-stretch pt-0.5">
        <time
          class="tabular-nums text-ink-400"
          :datetime="isoTime"
        >{{
          time
        }}</time>

        <div
          v-if="menu"
          class="-mb-3 -mt-1.5 transition-opacity focus-within:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100"
        >
          <AppMenu
            outlined
            :items="menuItems"
            @select="onMenuSelect"
          />
        </div>
      </div>
    </div>

    <p
      v-if="actionError"
      class="px-3 pb-3 text-red-600"
      role="alert"
    >
      {{ actionError }}
    </p>
  </li>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import IconAlert from "@/components/icons/IconAlert.vue";
import AppMenu, { type AppMenuItem } from "@/components/ui/AppMenu.vue";
import { useNotificationsStore } from "@/stores/notificationsStore";
import {
  formatNotificationTime,
  notificationPlace,
  notificationRingClass,
  notificationValueClass,
  READ_RING_CLASS,
  severityName,
  type NotificationItem,
} from "@/utils/notifications";

const UNSUPPORTED_ACTION = "Сервер пока не поддерживает это действие";

const props = withDefaults(
  defineProps<{
    item: NotificationItem;
    showDevice?: boolean;
    interactive?: boolean;
    variant?: "card" | "compact" | "plain";
    menu?: boolean;
  }>(),
  { showDevice: false, interactive: true, variant: "card", menu: false }
);

const emit = defineEmits<{ select: [item: NotificationItem] }>();

const store = useNotificationsStore();
const actionError = ref("");

const isRead = computed(() => props.item.isRead || store.isRead(props.item.id));
const ringClass = computed(() =>
  isRead.value ? READ_RING_CLASS : notificationRingClass(props.item)
);
const valueClass = computed(() => notificationValueClass(props.item));
const place = computed(() => notificationPlace(props.item, props.showDevice));
const time = computed(() => formatNotificationTime(props.item.occurredAt));
const isoTime = computed(() => new Date(props.item.occurredAt).toISOString());

const menuItems = computed<AppMenuItem[]>(() => [
  isRead.value
    ? {
        key: "unread",
        label: "Отметить непрочитанным",
        disabled: true,
        hint: UNSUPPORTED_ACTION,
      }
    : { key: "read", label: "Отметить прочитанным" },
  {
    key: "delete",
    label: "Удалить",
    danger: true,
    disabled: true,
    hint: UNSUPPORTED_ACTION,
  },
]);

function onSelect() {
  if (!props.interactive) return;
  if (!isRead.value) void store.markRead([props.item.id]);
  emit("select", props.item);
}

async function onMenuSelect(key: string) {
  if (key !== "read") return;
  actionError.value = "";
  const result = await store.markRead([props.item.id]);
  result.inspectErr((err) => {
    actionError.value = err;
  });
}
</script>
