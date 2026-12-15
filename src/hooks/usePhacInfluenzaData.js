import phac from "../data/phac-influenza.json";
import useRegionalInfluenzaData from "./useRegionalInfluenzaData";

export default function usePhacInfluenzaData(influenzaEnabled) {
  return useRegionalInfluenzaData(phac, influenzaEnabled);
}
