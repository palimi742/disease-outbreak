import cdc from "../data/surveillance/cdc-influenza.json";
import useRegionalInfluenzaData from "./useRegionalInfluenzaData";

export default function useCdcInfluenzaData(influenzaEnabled) {
  const data = useRegionalInfluenzaData(cdc, influenzaEnabled);
  return {
    ...data,
    showStates: data.showRegions,
    setShowStates: data.setShowRegions,
  };
}
