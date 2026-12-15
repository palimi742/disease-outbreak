import phac from "../data/surveillance/phac-influenza.json";
import useRegionalInfluenzaData from "./useRegionalInfluenzaData";

export default function usePhacInfluenzaData(influenzaEnabled) {
  return useRegionalInfluenzaData(phac, influenzaEnabled);
}
