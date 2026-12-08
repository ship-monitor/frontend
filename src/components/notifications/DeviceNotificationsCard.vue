<template>
  <NotificationsCard
    :items="visible"
    :loading="loading"
    :load-error="loadError"
    :can-show-more="canShowMore"
    :loading-more="loadingMore"
    :load-more-error="loadMoreError"
    :link-to="route.notifications({ device: deviceId })"
    @reload="reload"
    @show-more="showMore"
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

const {
  visible,
  loading,
  loadError,
  loadingMore,
  loadMoreError,
  canShowMore,
  reload,
  showMore,
} = useDeviceNotifications(
  computed(() => props.deviceId),
  computed(() => props.sensors)
);

onMounted(() => {
  void reload();
});
</script>
