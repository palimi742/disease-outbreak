import { withSharedInfluenza } from "../lib/surveillance/influenzaAdapters.js";
import cdcSnapshot from "../data/surveillance/cdc-influenza.json";
import useRegionalInfluenzaData from "./useRegionalInfluenzaData";

const cdc = withSharedInfluenza(cdcSnapshot, "cdc");

export default function useCdcInfluenzaData(influenzaEnabled) {
  const data = useRegionalInfluenzaData(cdc, influenzaEnabled);
  return {
    ...data,
    showStates: data.showRegions,
    setShowStates: data.setShowRegions,
  };
}
