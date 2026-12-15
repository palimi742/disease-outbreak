const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDate(value) {
  return value
    ? dateFormatter.format(new Date(`${value}T00:00:00Z`))
    : "Unavailable";
}

export function formatDateRange(start, end) {
  return dateFormatter.formatRange(
    new Date(`${start}T00:00:00Z`),
    new Date(`${end}T00:00:00Z`),
  );
}
