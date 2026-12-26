const rangeSelect = document.getElementById("analytics-range");
const customRange = document.getElementById("custom-range");
const rangeFeedback = document.getElementById("range-feedback");

rangeSelect?.addEventListener("change", () => {
  const isCustom = rangeSelect.value === "custom";
  if (customRange) customRange.hidden = !isCustom;
  if (rangeFeedback) rangeFeedback.textContent = isCustom ? "Choose dates for this illustrative preview." : "Example chart only; no store data is queried.";
});

document.getElementById("apply-range")?.addEventListener("click", () => {
  const from = document.getElementById("range-from").value;
  const to = document.getElementById("range-to").value;
  if (!from || !to) {
    rangeFeedback.textContent = "Choose both a start and end date.";
    return;
  }
  if (from > to) {
    rangeFeedback.textContent = "The start date must be on or before the end date.";
    return;
  }
  rangeFeedback.textContent = "Date range selected for the visual preview only; analytics are not connected.";
});
