export const patientSettings = {
  outpatient: "Outpatients",
  hospitalized: "Hospitalized",
  pooled: "Pooled: outpatients + hospitalized",
};
export function hasClassifiedShare(row) {
  return row?.status === "valid" && Number.isFinite(row.value);
}
