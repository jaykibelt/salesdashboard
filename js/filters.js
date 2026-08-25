// ============================================
// Filter Bar Logic
// ============================================
// Manages date range and staff filters.
// Dispatches a custom event when filters change.

const Filters = (() => {
  let currentFilters = {
    dateFrom: "",
    dateTo: "",
    staffId: "all",
    simMode: "all",
  };

  function init() {
    // Default: full data range (Jan 1 – May 31, 2026)
    currentFilters.dateFrom = "2026-01-01";
    currentFilters.dateTo = "2026-05-31";

    const dateFromEl = document.getElementById("filter-date-from");
    const dateToEl = document.getElementById("filter-date-to");
    const staffEl = document.getElementById("filter-staff");
    const simModeEl = document.getElementById("filter-sim-mode");
    const applyBtn = document.getElementById("filter-apply");
    const resetBtn = document.getElementById("filter-reset");

    if (dateFromEl) {
      dateFromEl.value = currentFilters.dateFrom;
      dateFromEl.addEventListener("change", (e) => (currentFilters.dateFrom = e.target.value));
    }
    if (dateToEl) {
      dateToEl.value = currentFilters.dateTo;
      dateToEl.addEventListener("change", (e) => (currentFilters.dateTo = e.target.value));
    }
    if (staffEl) {
      staffEl.addEventListener("change", (e) => (currentFilters.staffId = e.target.value));
    }
    if (simModeEl) {
      simModeEl.addEventListener("change", (e) => (currentFilters.simMode = e.target.value));
    }
    if (applyBtn) {
      applyBtn.addEventListener("click", () => dispatchFilterChange());
    }
    if (resetBtn) {
      resetBtn.addEventListener("click", () => resetFilters());
    }

    // Quick filter buttons
    document.querySelectorAll("[data-quick-filter]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        applyQuickFilter(e.currentTarget.getAttribute("data-quick-filter"));
      });
    });
  }

  function applyQuickFilter(range) {
    const today = new Date();
    let from = new Date();

    switch (range) {
      case "today":
        from = today;
        break;
      case "7d":
        from.setDate(today.getDate() - 7);
        break;
      case "30d":
        from.setDate(today.getDate() - 30);
        break;
      case "90d":
        from.setDate(today.getDate() - 90);
        break;
      case "all":
        from = new Date("2025-01-01");
        break;
    }

    currentFilters.dateFrom = from.toISOString().split("T")[0];
    currentFilters.dateTo = today.toISOString().split("T")[0];

    const dateFromEl = document.getElementById("filter-date-from");
    const dateToEl = document.getElementById("filter-date-to");
    if (dateFromEl) dateFromEl.value = currentFilters.dateFrom;
    if (dateToEl) dateToEl.value = currentFilters.dateTo;

    document.querySelectorAll("[data-quick-filter]").forEach((b) => b.classList.remove("active"));
    document.querySelector(`[data-quick-filter="${range}"]`)?.classList.add("active");

    dispatchFilterChange();
  }

  function resetFilters() {
    currentFilters = {
      dateFrom: "2026-01-01",
      dateTo: "2026-05-31",
      staffId: "all",
      simMode: "all",
    };

    const dateFromEl = document.getElementById("filter-date-from");
    const dateToEl = document.getElementById("filter-date-to");
    const staffEl = document.getElementById("filter-staff");
    const simModeEl = document.getElementById("filter-sim-mode");

    if (dateFromEl) dateFromEl.value = currentFilters.dateFrom;
    if (dateToEl) dateToEl.value = currentFilters.dateTo;
    if (staffEl) staffEl.value = "all";
    if (simModeEl) simModeEl.value = "all";

    document.querySelectorAll("[data-quick-filter]").forEach((b) => b.classList.remove("active"));
    document.querySelector('[data-quick-filter="90d"]')?.classList.add("active");

    dispatchFilterChange();
  }

  async function populateOptions() {
    try {
      const staffList = await API.fetchStaffList();
      const staffEl = document.getElementById("filter-staff");
      if (staffEl && staffList.length) {
        staffEl.innerHTML = '<option value="all">All Staff</option>';
        staffList.sort((a, b) => a.name.localeCompare(b.name)).forEach((s) => {
          staffEl.innerHTML += `<option value="${s.id}">${s.name}</option>`;
        });
      }
    } catch (error) {
      console.warn("Could not populate filter options:", error);
    }
  }

  function dispatchFilterChange() {
    document.dispatchEvent(
      new CustomEvent("filtersChanged", { detail: { ...currentFilters } })
    );
  }

  function getFilters() {
    return { ...currentFilters };
  }

  return { init, populateOptions, getFilters, resetFilters };
})();
