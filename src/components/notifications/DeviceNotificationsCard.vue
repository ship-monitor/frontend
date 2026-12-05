<template>
  <NotificationsCard
    :items="items"
    :loading="loading"
    :load-error="loadError"
    :link-to="route.notifications({ device: deviceId })"
    @reload="reload"
  />
</template>

<script setup lang="ts">
import { computed, onMounted } from "vue";
import NotificationsCard from "@/components/notifications/NotificationsCard.vue";
import { useDeviceNotifications } from "@/composables/useDeviceNotifications";
import { route } from "@/constants/routes";

const props = defineProps<{
  deviceId: string;
  sensors: Array<{ id: string; displayName: string }>;
}>();

const { items, loading, loadError, reload } = useDeviceNotifications(
  computed(() => props.deviceId),
  computed(() => props.sensors)
);

onMounted(() => {
  void reload();
});
</script>
