import { shallowRef, watch, type ShallowRef } from "vue";
import { useRoute, useRouter, type RouteLocationRaw } from "vue-router";
import type { CustomRouteMeta } from "@/router";

export function useBackTo(
  fallback: () => RouteLocationRaw
): ShallowRef<RouteLocationRaw> {
  const router = useRouter();
  const route = useRoute();

  const backTo = shallowRef<RouteLocationRaw>(fallback());

  watch(
    () => route.fullPath,
    () => {
      const previous: unknown = router.options.history.state.back;
      backTo.value =
        typeof previous === "string" &&
        (router.resolve(previous).meta as CustomRouteMeta).layout === "app"
          ? previous
          : fallback();
    },
    { immediate: true }
  );

  return backTo;
}
