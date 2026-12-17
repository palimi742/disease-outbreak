// PAHO epidemiological calendar: Sunday–Saturday; week 1 contains January 4.
// https://www3.paho.org/hq/dmdocuments/2016/2016-cha-epidemiological-calendar.pdf
const DAY = 86400000;
function firstWeekStart(year) {
  const fourth = new Date(Date.UTC(year, 0, 4));
  return fourth.getTime() - fourth.getUTCDay() * DAY;
}
export function pahoWeekPeriod(year, week) {
  if (!Number.isInteger(year) || year < 1900 || year > 9998)
    throw new Error("Invalid PAHO reporting year");
  const first = firstWeekStart(year);
  const weeks = (firstWeekStart(year + 1) - first) / (7 * DAY);
  if (!Number.isInteger(week) || week < 1 || week > weeks)
    throw new Error("Invalid PAHO reporting week");
  const start = first + (week - 1) * 7 * DAY;
  return {
    start: new Date(start).toISOString().slice(0, 10),
    end: new Date(start + 6 * DAY).toISOString().slice(0, 10),
  };
}

// Dates annotate the source's reporting labels, not individual case onset dates.
export function validatePahoReportingDates(input) {
  if (input.calendar !== "PAHO")
    throw new Error("Unsupported PAHO reporting calendar");
  const weekly = pahoWeekPeriod(input.reportingYear, input.reportingWeek);
  const accumulation = pahoWeekPeriod(
    input.reportingYear,
    input.accumulationStartWeek,
  );
  if (
    input.accumulationStartWeek !== 1 ||
    input.periodStart !== weekly.start ||
    input.periodEnd !== weekly.end ||
    input.accumulationStart !== accumulation.start
  )
    throw new Error(
      "PAHO reporting dates do not match source year/week labels",
    );
}
