<template>
  <span
    ref="anchor"
    class="inline-flex"
    @mouseenter="show"
    @mouseleave="hide"
  >
    <slot />
    <Teleport to="body">
      <Transition name="tooltip">
        <span
          v-if="open"
          ref="bubble"
          class="pointer-events-none fixed z-50 rounded-2xl border border-ink-200 bg-white px-5 py-1.5 text-center text-ink-900 shadow-[0_16px_32px_-12px_rgb(2_8_34/0.2)]"
          :style="position"
          aria-hidden="true"
        >
          <slot name="content" />
        </span>
      </Transition>
    </Teleport>
  </span>
</template>

<script setup lang="ts">
import { nextTick, onUnmounted, ref } from "vue";

const props = withDefaults(
  defineProps<{
    disabled?: boolean;
    placement?: "top" | "right";
  }>(),
  { disabled: false, placement: "top" }
);

const GAP = 8;
const EDGE = 8;

const anchor = ref<HTMLElement | null>(null);
const bubble = ref<HTMLElement | null>(null);
const open = ref(false);
const position = ref({ left: "", top: "", transform: "" });

function place() {
  const target = anchor.value;
  const tip = bubble.value;
  if (!target || !tip) return;

  const rect = target.getBoundingClientRect();
  const { width, height } = tip.getBoundingClientRect();
  const fitsRight =
    rect.right + width + GAP <= window.innerWidth - EDGE;

  if (props.placement === "right" && fitsRight) {
    position.value = {
      left: `${rect.right + GAP}px`,
      top: `${rect.top + rect.height / 2}px`,
      transform: "translate(0, -50%)",
    };
    return;
  }

  const half = width / 2;
  const center = Math.min(
    Math.max(rect.left + rect.width / 2, half + EDGE),
    window.innerWidth - half - EDGE
  );
  const above = rect.top - height - GAP >= EDGE;

  position.value = {
    left: `${center}px`,
    top: `${above ? rect.top - GAP : rect.bottom + GAP}px`,
    transform: above ? "translate(-50%, -100%)" : "translate(-50%, 0)",
  };
}

async function show() {
  if (props.disabled) return;
  open.value = true;
  await nextTick();
  place();
  window.addEventListener("scroll", place, true);
  window.addEventListener("resize", place);
}

function hide() {
  open.value = false;
  window.removeEventListener("scroll", place, true);
  window.removeEventListener("resize", place);
}

onUnmounted(hide);
</script>

<style scoped>
.tooltip-enter-active,
.tooltip-leave-active {
  transition: opacity 0.15s ease;
}

.tooltip-enter-from,
.tooltip-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .tooltip-enter-active,
  .tooltip-leave-active {
    transition: none;
  }
}
</style>
