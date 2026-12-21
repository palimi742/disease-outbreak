import useDataset from "./hooks/useDataset.js";
import useDengueData from "./hooks/useDengueData";
import {
  dengueMetric,
  dengueForArea,
  dengueAreaColor,
  dengueAreaDescription,
  dengueCardExplanation,
  dengueFreshness,
} from "./lib/surveillance/dengueView";
import { formatValue } from "./lib/surveillance/catalog";
import { Analytics } from "@vercel/analytics/react";
import { useRef, useState } from "react";
import LocationSearch from "./components/explorer/LocationSearch";
import GitHubLink from "./components/explorer/GitHubLink";
import AppHeader from "./components/AppHeader";
import Globe from "./components/Globe";
import SelectionCard from "./components/explorer/SelectionCard";
import MapKey from "./components/explorer/MapKey";
import LearnMoreDialog from "./components/explorer/LearnMoreDialog";
import useAutomaticInfluenzaData from "./hooks/useAutomaticInfluenzaData";
import useMexicoInfluenzaData from "./hooks/useMexicoInfluenzaData";
import { observationForArea, hasPositivity } from "./lib/influenza";
import {
  mexicoAreaColor,
  mexicoAreaDescription,
  hasClassifiedShare,
} from "./lib/mexicoInfluenza";
import "./components/explorer/Explorer.css";

function App() {
  const globeRef = useRef(null);
  const catalog = useDataset("diseaseCatalog");
  const [selectedDiseaseId, setSelectedDiseaseId] = useState(null);
  const selectedDisease = catalog.data?.diseases.find(
    ({ id }) => id === selectedDiseaseId,
  );
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [metric, setMetric] = useState("positivity");
  const [learnMoreOpen, setLearnMoreOpen] = useState(false);
  const enabled = selectedDisease?.id === "influenza";
  const data = useAutomaticInfluenzaData(enabled);
  const dengueMode = selectedDisease?.id === "dengue";
  const dengue = useDengueData(dengueMode);
  const activeDengueMetric = dengue.metric ?? dengueMetric;
  const dengueObservation = dengueForArea(selectedRegion, dengue.observations);
  const mexicoMode = enabled && metric === "mexico_classified_share";
  const mexico = useMexicoInfluenzaData(selectedRegion, mexicoMode);
  const selectedObservation = observationForArea(
    selectedRegion,
    data.observations,
    data.regionalObservations,
    data.regionalCountries,
  );
  const isRegionalData = selectedObservation?.areaId != null;
  const nationalFallback =
    data.regionalCountries.has(selectedRegion?.properties.adm0_a3) &&
    !isRegionalData;
  const value = dengueMode
    ? (dengueObservation?.value ?? null)
    : mexicoMode
      ? hasClassifiedShare(mexico.selectedObservation)
        ? mexico.selectedObservation.shared.value
        : null
      : hasPositivity(selectedObservation)
        ? selectedObservation.shared.value
        : null;
  const activeData = dengueMode ? dengue : mexicoMode ? mexico : data;
  const details = useDataset(
    dengueMode
      ? "dengueDetails"
      : mexicoMode
        ? mexico.periodEnd
          ? `mexicoDetails:${mexico.periodEnd}`
          : null
        : "influenzaDetails",
    learnMoreOpen && activeData.ready && (enabled || dengueMode),
  );
  const detailRow = (row) =>
    row?.detailId
      ? dengueMode
        ? details.data?.observations[row.detailId]
        : details.data?.[row.detailId]
      : row;
  const detailedDengue =
    details.data && dengueMode
      ? { ...dengue, sourceProfiles: details.data.sourceProfiles }
      : dengue;
  const detailedMexico =
    details.data && mexicoMode
      ? {
          ...mexico,
          selectedObservation: detailRow(mexico.selectedObservation),
          breakdown: mexico.breakdown.map(detailRow),
        }
      : mexico;
  const loadingMessage = activeData.error
    ? "Could not load this dataset. Open Learn more to retry."
    : !activeData.ready
      ? `Loading ${dengueMode ? "dengue" : mexicoMode ? "Mexico" : "influenza"} data…`
      : null;
  const explanation = dengueMode
    ? dengueCardExplanation(
        dengueObservation,
        dengue.description,
        selectedRegion,
      )
    : Number.isFinite(value)
      ? mexicoMode
        ? "The share of confirmed-or-negative USMER cases classified as influenza, for the selected patient setting and onset week. This is not the share of residents infected."
        : `The share of reported surveillance specimens positive for influenza${!isRegionalData && selectedRegion?.properties.adm0_a3 ? `, using national data for ${selectedObservation.countryName}` : ""}. This is not the share of residents infected.`
      : null;

  return (
    <div className="app">
      <AppHeader
        catalog={catalog}
        selectedDisease={selectedDisease}
        onDiseaseSelect={(id) => {
          if (!catalog.data?.diseases.some((entry) => entry.id === id)) return;
          setSelectedDiseaseId(id);
          setLearnMoreOpen(false);
        }}
      />
      <main
        aria-label="Disease globe explorer"
        aria-busy={
          (enabled || dengueMode) && !activeData.ready && !activeData.error
        }
      >
        <Globe
          ref={globeRef}
          selectedRegion={selectedRegion}
          onRegionSelect={setSelectedRegion}
          observations={data.observations}
          influenzaEnabled={enabled}
          regionalObservations={data.regionalObservations}
          regionalEnabled={data.regionalCountries}
          getAreaColor={
            dengueMode
              ? (area) =>
                  dengueAreaColor(area, dengue.observations, dengue.color)
              : mexicoMode
                ? (area) => mexicoAreaColor(area, mexico.observations)
                : undefined
          }
          getAreaDescription={
            dengueMode
              ? (area) => dengueAreaDescription(area, dengue.observations)
              : mexicoMode
                ? (area) =>
                    mexicoAreaDescription(
                      area,
                      mexico.observations,
                      mexico.source.snapshotDate,
                    )
                : undefined
          }
        />
        <LocationSearch
          onSelect={(area) => {
            setSelectedRegion(area);
            globeRef.current?.focusArea(area);
          }}
        />
        <GitHubLink />
        {enabled || dengueMode ? (
          <>
            <SelectionCard
              name={selectedRegion?.properties.name}
              value={value}
              formattedValue={
                !activeData.ready
                  ? activeData.error
                    ? "Unavailable"
                    : "Loading…"
                  : dengueMode
                    ? formatValue(value, activeDengueMetric)
                    : undefined
              }
              explanation={explanation}
              status={
                loadingMessage ??
                (dengueMode
                  ? dengueFreshness(
                      dengueObservation,
                      dengue.sourceProfiles,
                      selectedRegion,
                      dengue.coverage,
                    )
                  : undefined)
              }
              onLearnMore={() => setLearnMoreOpen(true)}
            />
            <MapKey
              mexicoMode={mexicoMode}
              metric={dengueMode ? activeDengueMetric : undefined}
              metricColor={dengueMode ? dengue.color : undefined}
              reportingNote={
                dengueMode
                  ? "2026 reports only. Reporting periods vary: weekly, monthly and year-to-date counts."
                  : undefined
              }
            />
          </>
        ) : (
          <SelectionCard
            name={selectedRegion?.properties.name}
            status={
              selectedDisease
                ? `A map view for ${selectedDisease.name} is not available in this version.`
                : "Choose a disease to view reported data."
            }
          />
        )}
      </main>
      <Analytics />
      <LearnMoreDialog
        open={learnMoreOpen}
        loadState={{
          loading: !activeData.ready || details.status !== "ready",
          error: activeData.error ?? details.error,
          retry: activeData.error ? activeData.retry : details.retry,
        }}
        dengue={dengueMode ? detailedDengue : null}
        dengueObservation={detailRow(dengueObservation)}
        onClose={() => setLearnMoreOpen(false)}
        metric={metric}
        onMetricChange={setMetric}
        mexicoMode={mexicoMode}
        mexico={detailedMexico}
        data={data}
        selectedRegion={selectedRegion}
        selectedObservation={detailRow(selectedObservation)}
        isRegionalData={isRegionalData}
        nationalFallback={nationalFallback}
      />
    </div>
  );
}
export default App;
