"""Convert the included NOAA text snapshots to browser-ready data."""
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
data = root / "data"


def load_tokens(filename):
    return [
        line.split()
        for line in (data / filename).read_text().splitlines()
        if line.strip() and not line.lstrip().startswith("#")
    ]


annual = [
    {"year": int(year), "ppm": float(mean), "uncertainty": float(uncertainty)}
    for year, mean, uncertainty in load_tokens("co2_annmean_mlo.txt")
    if 1959 <= int(year) <= 2025 and float(mean) > 0
]
monthly = [
    {
        "year": int(year),
        "month": int(month),
        "ppm": float(mean),
        "adjusted": float(adjusted) if float(adjusted) > 0 else None,
        "days": int(days) if int(days) >= 0 else None,
        "uncertainty": float(uncertainty) if float(uncertainty) >= 0 else None,
    }
    for year, month, decimal_date, mean, adjusted, days, stdev, uncertainty
    in load_tokens("co2_mm_mlo.txt") if 1959 <= int(year) <= 2025 and float(mean) > 0
]
assert len(annual) == 67 and len(monthly) == 67 * 12
assert len({(r["year"], r["month"]) for r in monthly}) == len(monthly)
assert annual[0]["year"] == 1959 and annual[-1]["year"] == 2025
out = {"annual": annual, "monthly": monthly}
render = "window.CO2_DATA = " + json.dumps(out, separators=(",", ":"), allow_nan=False) + ";\n"
(data / "observations.js").write_text(render)
print(f"Bundled {len(annual)} annual and {len(monthly)} monthly NOAA records")
