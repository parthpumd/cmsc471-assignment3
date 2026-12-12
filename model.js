/* Data rules that are independent of the page and easy to test. */
(function expose(root) {
  "use strict";

  function createModel(data) {
    const annualByYear = new Map(data.annual.map(row => [row.year, row]));
    const monthsByYear = new Map();
    for (const row of data.monthly) {
      if (!monthsByYear.has(row.year)) monthsByYear.set(row.year, []);
      monthsByYear.get(row.year).push(row);
    }
    const years = Array.from(annualByYear.keys()).sort((a, b) => a - b);

    function change(year) {
      const current = annualByYear.get(year);
      const previous = annualByYear.get(year - 1);
      return current && previous ? current.ppm - previous.ppm : null;
    }

    function months(year, mode = "observed") {
      const annual = annualByYear.get(year);
      return (monthsByYear.get(year) || []).slice().sort((a, b) => a.month - b.month).map(row => ({
        ...row,
        value: mode === "adjusted" ? row.adjusted : mode === "offset" ? row.ppm - annual.ppm : row.ppm
      }));
    }

    function monthGap(year, comparison, month, mode = "observed") {
      const a = months(year, mode).find(row => row.month === month)?.value;
      const b = months(comparison, mode).find(row => row.month === month)?.value;
      return Number.isFinite(a) && Number.isFinite(b) ? a - b : null;
    }

    // Only compare adjacent months in the selected year. A missing month
    // cannot be treated as zero or silently crossed. Earliest wins a tie.
    function largestMonthlyDrop(year, mode = "observed") {
      const rows = months(year, mode);
      const tolerance = 1e-9;

      return rows.reduce((biggestDrop, to, index) => {
        const from = rows[index - 1];
        if (!from || to.month !== from.month + 1) return biggestDrop;
        if (!Number.isFinite(from.value) || !Number.isFinite(to.value)) return biggestDrop;

        const delta = to.value - from.value;
        const bestDelta = biggestDrop ? biggestDrop.delta : 0;
        if (delta < bestDelta - tolerance) {
          return {from, to, delta};
        }
        return biggestDrop;
      }, null);
    }

    function seasonalSwing(year, mode = "observed") {
      const rows = months(year, mode).filter(row => Number.isFinite(row.value));
      if (rows.length < 2) return null;
      const high = rows.reduce((best, row) => row.value > best.value ? row : best);
      const low = rows.reduce((best, row) => row.value < best.value ? row : best);
      return {high, low, amplitude: high.value - low.value};
    }

    return {years, annual: year => annualByYear.get(year), change, months, monthGap, largestMonthlyDrop, seasonalSwing};
  }

  if (typeof module !== "undefined" && module.exports) module.exports = {createModel};
  else root.CO2Model = {createModel};
})(typeof window !== "undefined" ? window : globalThis);
