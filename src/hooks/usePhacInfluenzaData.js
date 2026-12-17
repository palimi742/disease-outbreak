import { withSharedInfluenza } from "../lib/surveillance/influenzaAdapters.js";
import phacSnapshot from "../data/surveillance/phac-influenza.json";
import useRegionalInfluenzaData from "./useRegionalInfluenzaData";

const phac = withSharedInfluenza(phacSnapshot, "phac");

export default function usePhacInfluenzaData(influenzaEnabled) {
  return useRegionalInfluenzaData(phac, influenzaEnabled);
}
