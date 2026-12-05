import type { DeviceNotification, NotificationSeverity } from "@/data";

export type NotificationSeverityFilter = NotificationSeverity | "all";

export type NotificationItem = {
  id: string;
  deviceId: string;
  sensorId: string | null;
  deviceName: string;
  sensorName: string | null;
  title: string;
  type: string;
  severity: NotificationSeverity;
  occurredAt: number;
  value: string | null;
  isRead: boolean;
};

export type NotificationFilters = {
  severity: NotificationSeverityFilter;
  deviceId: string;
};

export type NotificationDay = {
  key: string;
  label: string;
  items: NotificationItem[];
};

const TITLES: Record<string, string> = {
  "temperature-high": "Температура выше нормы",
  "temperature-low": "Температура ниже нормы",
};

const SEVERITIES: readonly NotificationSeverity[] = [
  "critical",
  "warning",
  "info",
];

const SEVERITY_FILTER_LABEL: Record<NotificationSeverity, string> = {
  critical: "Критичные",
  warning: "Предупреждения",
  info: "Информационные",
};

const SEVERITY_NAME: Record<NotificationSeverity, string> = {
  critical: "Критично",
  warning: "Предупреждение",
  info: "Информация",
};

export const SEVERITY_RING_CLASS: Record<NotificationSeverity, string> = {
  critical: "border-red-500 text-red-600",
  warning: "border-amber-500 text-amber-600",
  info: "border-brand-500 text-brand-600",
};

export const READ_RING_CLASS = "border-ink-200 text-ink-400";

export const SEVERITY_VALUE_CLASS: Record<NotificationSeverity, string> = {
  critical: "text-red-600",
  warning: "text-ink-900",
  info: "text-ink-900",
};

const TYPE_RING_CLASS: Record<string, string> = {
  "temperature-high": "border-red-500 text-red-600",
  "temperature-low": "border-sky-500 text-sky-600",
};

const TYPE_VALUE_CLASS: Record<string, string> = {
  "temperature-high": "text-red-600",
  "temperature-low": "text-sky-600",
};

export const SEVERITY_FILTERS: Array<{
  value: NotificationSeverityFilter;
  label: string;
}> = [
  { value: "all", label: "Все" },
  ...SEVERITIES.map((severity) => ({
    value: severity,
    label: SEVERITY_FILTER_LABEL[severity],
  })),
];

export const severityName = (severity: NotificationSeverity): string =>
  SEVERITY_NAME[severity];

export const notificationRingClass = (item: NotificationItem): string =>
  TYPE_RING_CLASS[item.type] ?? SEVERITY_RING_CLASS[item.severity];

export const notificationValueClass = (item: NotificationItem): string =>
  TYPE_VALUE_CLASS[item.type] ?? SEVERITY_VALUE_CLASS[item.severity];

export const parseSeverityFilter = (
  value: unknown
): NotificationSeverityFilter =>
  typeof value === "string" && (SEVERITIES as readonly string[]).includes(value)
    ? (value as NotificationSeverity)
    : "all";

export const notificationItem = (
  item: DeviceNotification,
  deviceName: string,
  sensorName: string | null
): NotificationItem => {
  const temperature = item.data["temperature"];

  return {
    id: item.id,
    deviceId: item.deviceId,
    sensorId: item.sensorId,
    deviceName,
    sensorName,
    title: TITLES[item.type] ?? item.type,
    type: item.type,
    severity: item.severity,
    occurredAt: item.occurredAt,
    value:
      item.sensorId !== null &&
      typeof temperature === "number" &&
      Number.isFinite(temperature)
        ? `${temperature.toFixed(1)}°C`
        : null,
    isRead: item.isRead,
  };
};

export const filterNotifications = (
  items: NotificationItem[],
  filters: NotificationFilters
): NotificationItem[] => {
  const byDevice =
    filters.deviceId === ""
      ? items
      : items.filter((item) => item.deviceId === filters.deviceId);

  if (filters.severity === "all") return byDevice;

  return byDevice.filter((item) => item.severity === filters.severity);
};

export const notificationPlace = (
  item: NotificationItem,
  showDevice: boolean
): string =>
  [showDevice ? item.deviceName : "", item.sensorName]
    .filter(Boolean)
    .join(" · ");

export const formatNotificationTime = (timestamp: number): string =>
  new Date(timestamp).toLocaleTimeString("ru", {
    hour: "2-digit",
    minute: "2-digit",
  });

const pad = (value: number): string => String(value).padStart(2, "0");

const dayKey = (timestamp: number): string => {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export const notificationDayLabel = (
  timestamp: number,
  now: number = Date.now()
): string => {
  const date = new Date(timestamp);
  const key = dayKey(timestamp);

  if (key === dayKey(now)) return "сегодня";

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (key === dayKey(yesterday.getTime())) return "вчера";

  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
};

export const groupNotificationsByDay = (
  items: NotificationItem[],
  now: number = Date.now()
): NotificationDay[] => {
  const groups: NotificationDay[] = [];

  for (const item of items) {
    const key = dayKey(item.occurredAt);
    const existing = groups.find((group) => group.key === key);
    if (existing) {
      existing.items.push(item);
    } else {
      groups.push({
        key,
        label: notificationDayLabel(item.occurredAt, now),
        items: [item],
      });
    }
  }

  return groups;
};
