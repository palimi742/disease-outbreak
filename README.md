# Outbreak Tracker

An interactive global disease surveillance platform. Search for a disease and explore reported observations by country, state, or province on a 3D globe. Inspect reporting dates, sources and definitions to understand the data behind each measurement.

**Live application:** [Outbreak Tracker](https://disease-outbreak-nu.vercel.app)

## Features

- Interactive globe with disease and location search.
- Geographic color scales based on each disease's available surveillance metrics.
- Detailed observations with reporting periods, source attribution and coverage limitations.
- PostgreSQL-backed API with validated data imports and historical observation storage.
- Fifteen searchable disease and surveillance entries are deployed, with national and regional reporting where available.

The application displays the latest validated imported snapshots, not real-time infection estimates. Data updates are currently manual. Missing observations are distinguished from reported zero.

## Tech stack

| Layer         | Technology                |
| ------------- | ------------------------- |
| Frontend      | React, Vite               |
| Visualization | D3, TopoJSON              |
| Backend       | Node.js, Vercel Functions |
| Database      | PostgreSQL, Neon          |
| Hosting       | Vercel                    |

## Run locally

Requires Node.js compatible with Vite 8 (Node 20.19+ or 22.12+) and npm.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. The included prepared snapshots allow local development without database credentials or raw source downloads.

For database-backed development, migrations and deployment configuration, see the [database guide](database/README.md).

## Roadmap

| Phase | Milestone                                            | Status                                   |
| ----- | ---------------------------------------------------- | ---------------------------------------- |
| 1     | Interactive globe and disease search                 | Complete                                 |
| 2     | Influenza and dengue data integration                | Complete                                 |
| 3     | PostgreSQL persistence and shared data contracts     | Complete                                 |
| 4     | Neon and Vercel production deployment                | Complete (targeted verification)         |
| 5     | Dynamic disease catalog and search                   | Complete                                 |
| 6     | Reusable disease visualization architecture          | Complete                                 |
| 7     | Expand disease and regional coverage                 | Complete                                 |
| 8     | Automated ingestion, validation and monitoring       | In progress                              |
| 9     | National disease expansion                           | Deployed (coverage improvements pending) |
| 10    | Historical timelines, charts and coverage indicators | Planned                                  |
| 11    | Compatible disease comparisons                       | Planned                                  |
| 12    | Optional source-grounded AI features                 | Planned                                  |

The 15-entry catalog is live. Further coverage and map visualization improvements are tracked in the [Phase 9 follow-up TODOs](docs/roadmap.md#phase-9-follow-up-todo--data-coverage). The local preview requires separate source files; the static fallback retains the original three diseases.

Automated ingestion and operational monitoring are in progress, beginning with the PHAC regional Measles pilot. Public data publication remains manual. See the [source review](docs/phase-8-source-review.md) and [detailed roadmap](docs/roadmap.md) for implementation steps and completion criteria.

## Documentation

| Guide                                                    | Contents                                                               |
| -------------------------------------------------------- | ---------------------------------------------------------------------- |
| [Development roadmap](docs/roadmap.md)                   | Planned milestones and completion criteria                             |
| [Project status](docs/project-status.md)                 | Development progress and verification history                          |
| [Surveillance data](docs/data-sources.md)                | Data providers, disease-specific methodology and preparation workflows |
| [Surveillance contracts](docs/surveillance-contracts.md) | Shared data model and source adapters                                  |
| [Database guide](database/README.md)                     | PostgreSQL, Neon, API and deployment setup                             |
| [Development guide](docs/development.md)                 | Testing and performance checks                                         |
| [Attributions](docs/attributions.md)                     | Third-party data, asset and license notices                            |

## License

Project code and documentation are licensed under [MIT](LICENSE). Third-party data, assets and dependencies retain their own terms; some datasets are restricted to noncommercial use. See [attributions and reuse terms](docs/attributions.md) for details.
