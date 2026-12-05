<script setup lang="ts">
import { type Component, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/stores/authStore";
import { useNotificationsStore } from "@/stores/notificationsStore";
import { ROUTES } from "@/constants/routes";
import { LANDING_URL } from "@/constants/contacts";
import IconLogout from "@/components/icons/IconLogout.vue";
import IconPulse from "@/components/icons/IconPulse.vue";
import IconPerson from "@/components/icons/IconPerson.vue";
import NotificationsLink from "@/components/notifications/NotificationsLink.vue";

const authStore = useAuthStore();
const notificationsStore = useNotificationsStore();
const router = useRouter();

type NavigationItem = { label: string; link: string; icon: Component };
const NAVIGATION_ITEMS: NavigationItem[] = [
  { label: "Мониторинг", link: ROUTES.DASHBOARD, icon: IconPulse },
  { label: "Профиль", link: ROUTES.PROFILE, icon: IconPerson },
];

onMounted(() => {
  void notificationsStore.loadUnreadCount();
});

const logoutHandler = async () => {
  await authStore.logout();
  notificationsStore.reset();
  void router.push({ path: ROUTES.LOGIN });
};
</script>
<template>
  <div class="flex flex-col lg:flex-row min-h-screen bg-ink-50">
    <!-- ====== Мобильный хедер ====== -->
    <header
      class="lg:hidden bg-ink-900 text-white px-4 py-3 flex items-center justify-between sticky top-0 z-40 border-b border-ink-800"
    >
      <router-link
        :to="ROUTES.DASHBOARD"
        class="flex items-center gap-2"
      >
        <span
          class="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center font-bold text-sm"
        >C</span>
        <h2 class="text-lg font-bold tracking-tight font-accent uppercase">
          Coldstat
        </h2>
      </router-link>
      <router-link
        :to="ROUTES.CONNECT_DEVICE"
        class="px-2 py-1.5 bg-brand-600 content-center text-white rounded-lg text-sm font-medium touch-target transition-colors hover:bg-brand-600"
      >
        Подключить устройство
      </router-link>
    </header>

    <!-- ====== Боковое меню (десктоп) ====== -->
    <aside
      class="hidden h-fit z-40 lg:flex bg-ink-900 text-white flex-col lg:w-64 lg:min-h-screen lg:sticky lg:top-0"
    >
      <!-- Логотип -->
      <div class="hidden lg:block p-5 border-b border-ink-800">
        <a
          :href="LANDING_URL"
          class="flex items-center gap-3"
        >
          <span
            class="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center font-bold text-base shadow-lg shadow-brand-600/20"
          >C</span>
          <h2 class="text-lg font-bold tracking-tight font-accent uppercase">
            Coldstat
          </h2>
        </a>
      </div>

      <!-- Навигация -->
      <nav class="p-4 space-y-1.5 overflow-y-auto">
        <router-link
          v-for="item in NAVIGATION_ITEMS"
          :key="item.link"
          :to="item.link"
          class="flex items-center gap-3 px-4 py-3 rounded-xl text-ink-300 hover:bg-ink-800 hover:text-white transition-all duration-150 touch-target group"
          active-class="!bg-brand-500/15 !text-brand-300 font-medium"
        >
          <component
            :is="item.icon"
            class="size-5 transition-transform group-hover:scale-110"
          />
          <span class="text-base">{{ item.label }}</span>
        </router-link>
      </nav>

      <div class="flex-1" />

      <!-- Действие -->
      <div class="p-4">
        <router-link
          :to="ROUTES.CONNECT_DEVICE"
          class="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl bg-brand-600 text-white font-medium hover:bg-brand-700 transition-colors touch-target"
        >
          Подключить устройство
        </router-link>
      </div>

      <!-- Низ: выход и поддержка -->
      <div class="p-4 border-t border-ink-800 space-y-3">
        <notifications-link variant="sidebar" />
        <button
          class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-ink-300 hover:text-red-400 hover:bg-ink-800 transition-colors touch-target"
          @click="logoutHandler"
        >
          <icon-logout class="size-5" />
          <span class="text-base font-medium">Выйти</span>
        </button>
        <div class="flex items-center gap-3 px-2 pt-1">
          <div
            class="w-9 h-9 rounded-full bg-ink-700 flex items-center justify-center text-sm font-semibold"
          >
            А
          </div>
          <div class="min-w-0">
            <p class="text-sm text-white truncate">
              Поддержка
            </p>
            <p class="text-xs text-ink-400 truncate">
              Шевцов А.
            </p>
          </div>
        </div>
      </div>
    </aside>

    <!-- ====== Правая часть (контент) ====== -->
    <div class="flex-1 flex flex-col min-h-screen">
      <!-- Основной контент -->
      <main class="flex-1 overflow-hidden p-3 sm:p-4 lg:p-8">
        <slot />
      </main>

      <!-- Мобильная нижняя панель навигации -->
      <nav
        class="lg:hidden bg-white border-t border-ink-200 flex justify-around py-2 sticky bottom-0 z-30 safe-bottom"
      >
        <template
          v-for="(item, index) in NAVIGATION_ITEMS"
          :key="item.link"
        >
          <router-link
            :to="item.link"
            class="flex flex-col items-center gap-0.5 px-1 py-1 text-ink-400 hover:text-brand-600 transition-colors touch-target"
            active-class="!text-brand-600"
          >
            <component
              :is="item.icon"
              class="size-6"
            />
            <span class="text-xs font-medium">{{ item.label }}</span>
          </router-link>
          <notifications-link
            v-if="index === 0"
            variant="bar"
          />
        </template>
        <button
          class="flex flex-col items-center gap-0.5 px-1 py-1 text-ink-400 hover:text-red-500 transition-colors touch-target"
          @click="logoutHandler"
        >
          <icon-logout class="size-6" />
          <span class="text-xs font-medium">Выйти</span>
        </button>
      </nav>
    </div>
  </div>
</template>
