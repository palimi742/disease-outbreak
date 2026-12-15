# Country code lookup

`country-codes.json` maps numeric country IDs (zero-padded ISO numeric codes)
to three-letter country codes. Derived from the `ccn3` and `cca3` fields in
[mledoze/countries](https://github.com/mledoze/countries), downloaded 2026-12-15.
Licensed under the Open Database License (ODbL); see `country-codes-LICENSE.txt`.
No mapping is inferred from a country's display name. Boundaries without a
numeric ID remain unmatched. North American administrative shapes use their
existing `adm0_a3` property and display national observations.
