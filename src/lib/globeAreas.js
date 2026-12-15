import { feature } from "topojson-client";
import world from "../data/countries-110m.json";
import regionalWorld from "../data/north-america-regions.json";

export const allCountries = feature(world, world.objects.countries).features;
export const countries = allCountries
  .filter((country) => !["840", "124", "484"].includes(String(country.id)))
  .map((country) => ({
    ...country,
    id: country.id ?? `country:${country.properties.name}`,
  }));
export const regions = feature(
  regionalWorld,
  regionalWorld.objects.regions,
).features;
export const searchAreas = [...allCountries, ...regions];
