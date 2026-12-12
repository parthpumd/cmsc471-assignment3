# The Same Air, Two Clocks
CMSC 471 · Assignment 3

Team: Parth Patel and Pratyaksh.

Why can atmospheric CO₂ fall over several months even when the long-term record rises? This explorable connects annual concentration, year-over-year changes, and the seasonal cycle in the Mauna Loa series from NOAA Global Monitoring Laboratory and Scripps.

## Run it
Unzip the package and open `index.html` in a browser. No installation, server, or network access is needed for the interactive charts. The dataset is bundled. The sources section can go online to the original files.

## Interactions to check
- Find 2025. Compare 427.35 ppm with the 2024 annual mean (424.61 ppm), and read the slower rise (+2.74 ppm vs. +3.53 ppm the year before).
- Scrub the year or click an annual chart. Both annual charts and the monthly panel move together. Inspect 1959 to confirm that no prior-year change is shown.
- Look at May and October 2025; the within-year drop is a different comparison from October in two years. Switch between the observed, seasonally adjusted, and relative-to-each-year’s-mean modes.
- Turn on **Highlight biggest drop**. In observed mode for 2025, July to August is highlighted (2.39 ppm lower). In seasonally adjusted mode, the largest drop is January to February (0.24 ppm lower). The highlight uses adjacent months of the focus year, not the comparison year; missing values are skipped and ties use the earliest pair.
- Pick 2022 or 2023. The station note identifies part of that record as observations from Maunakea after the eruption.

- The chart caption compares the selected year’s monthly high-to-low range with its annual change. In 2025, observed values span 6.14 ppm versus a 2.74 ppm annual rise. In the adjusted view, the within-year range is 2.31 ppm.

## Data and reproducibility
NOAA [Mauna Loa trends](https://gml.noaa.gov/ccgg/trends/mlo.html), [annual data](https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_annmean_mlo.txt), and [monthly data](https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.txt). Snapshot metadata dates the NOAA source files to November 19, 2026. The exact raw text snapshots are included. Run `python3 tools/prepare_data.py` to reproduce `data/observations.js`. It selects complete calendar years 1959–2025, drops original comment lines, renames the used fields, and maps negative metadata sentinels to null. NOAA’s published gap treatment is retained; no missing observations are filled by this project. The browser computes consecutive annual differences and optional monthly-minus-annual offsets. The ppm values are concentrations, not emissions.

## Source layout
- `index.html`, `style.css`: editorial page and responsive layout.
- `app.js`, `model.js`: visual and data interactions, separated from data parsing.
- `data/`, `tools/prepare_data.py`: original NOAA snapshots and the reproducible derived data file.
- `tests/model.test.cjs`: runnable checks, `node --test tests/model.test.cjs`.

## Team contribution
Parth Patel contributed the seasonal-swing calculation and the comparison with annual change in the chart caption.

## AI disclosure
ChatGPT helped scope the project, locate NOAA data, write the prototype, rewrite the biggest-drop calculation using Array.reduce in model.js, and draft the documentation. The observations come from NOAA and Scripps, not AI.
