# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is enabled on this template. See [this documentation](https://react.dev/learn/react-compiler) for more information.

Note: This will impact Vite dev & build performances.
You can also try [the experimental native React Compiler support in plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md#rust-react-compiler) by using `compiler: true` in the plugin options instead of using the Babel plugin.

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Influenza globe

Run `npm run dev`. Influenza is selected initially, with the preparation
script's suggested reporting week and sentinel surveillance. Choose a week
or source to recolor all available countries. Other diseases currently have
no connected observations. Gray means unavailable, while 0% has its own valid
color. The fixed 0–100% scale is shared across all weeks and sources.

Click a country or region for its value, source, and denominator method.
States/provinces share their country's national value; no state-level
observations are included. Geographic code attribution is documented in
`src/data/country-codes-README.md`. Small territories may be absent from the
simplified world geometry. Coverage counts describe the dataset, including
territories absent from that geometry.

Run `node --test scripts/globe-data.test.js` to check the geographic joins,
source/week filtering, and missing-versus-zero coloring.

## React organization

- `App.jsx`: page composition and selected disease/region state.
- `components/AppHeader.jsx`: branding and disease search.
- `components/influenza/DataControls.jsx`: week and surveillance selectors.
- `components/influenza/InfluenzaPanel.jsx`: assembles the data sidebar.
- `components/influenza/PositivityLegend.jsx`: scale and missing-data key.
- `components/influenza/CountryDetails.jsx`: selected area's national observation.
- `hooks/useInfluenzaData.js`: filter state, dataset lookup, and coverage count.
- `config/diseases.js`: disease names and surveillance labels.
- `lib/influenza.js`: geographic joins, filtering, colors, and descriptions.

Influenza controls and panel styles live beside their components. Global layout
and globe styles remain in `index.css`.
