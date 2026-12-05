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
import { useSensorNotifications } from "@/composables/useSensorNotifications";
import { route } from "@/constants/routes";

const props = defineProps<{
  deviceId: string;
  sensorId: string;
  sensorName: string;
}>();

const { items, loading, loadError, reload } = useSensorNotifications(
  computed(() => props.deviceId),
  computed(() => props.sensorId),
  computed(() => props.sensorName)
);

onMounted(() => {
  void reload();
});
</script>
