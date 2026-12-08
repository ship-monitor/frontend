const pad = (value: number): string => String(value).padStart(2, "0");

const isSameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

export const formatDate = (timestamp: number): string => {
  const date = new Date(timestamp);

  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
};

export const formatInfoTime = (
  timestamp: number,
  now: number = Date.now()
): string => {
  const date = new Date(timestamp);
  const time = date.toLocaleTimeString("ru", {
    hour: "2-digit",
    minute: "2-digit",
  });

  if (isSameDay(date, new Date(now))) return time;

  return `${time} ${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${pad(
    date.getFullYear() % 100
  )}`;
};
