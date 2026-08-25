// ============================================
// Main Application — DOM Rendering & Logic
// ============================================

const App = (() => {
  let ordersCache = [];
  let currentPage = 1;
  const rowsPerPage = 12;
  let sortColumn = "order_date_time";
  let sortDirection = "desc";
  let searchQuery = "";

  // ---- Initialize ----
  async function init() {
    renderHeaderDate();
    Filters.init();
    setupEventListeners();
    setupSidebar();
    showLoadingState();

    await Filters.populateOptions();
    await loadDashboardData(Filters.getFilters());
    showAPIStatus();
  }

  function renderHeaderDate() {
    const el = document.getElementById("header-date");
    if (el) {
      el.textContent = new Date().toLocaleDateString("en-IN", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    }
  }

  function showAPIStatus() {
    const statusEl = document.getElementById("api-status-text");
    if (statusEl) {
      statusEl.textContent = API.isConfigured() ? "API Connected" : "Not Configured";
    }
  }

  // ---- Event Listeners ----
  function setupEventListeners() {
    document.addEventListener("filtersChanged", (e) => {
      loadDashboardData(e.detail);
    });

    const searchInput = document.getElementById("table-search-input");
    if (searchInput) {
      let debounceTimer;
      searchInput.addEventListener("input", (e) => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          searchQuery = e.target.value.toLowerCase();
          currentPage = 1;
          renderTable();
        }, 300);
      });
    }
  }

  // ---- Sidebar ----
  function setupSidebar() {
    const menuBtn = document.getElementById("mobile-menu-btn");
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebar-overlay");

    if (menuBtn && sidebar) {
      menuBtn.addEventListener("click", () => {
        sidebar.classList.toggle("open");
        overlay?.classList.toggle("show");
      });
    }
    if (overlay) {
      overlay.addEventListener("click", () => {
        sidebar?.classList.remove("open");
        overlay.classList.remove("show");
      });
    }

    document.querySelectorAll(".nav-item").forEach((item) => {
      item.addEventListener("click", (e) => {
        document.querySelectorAll(".nav-item").forEach((i) => i.classList.remove("active"));
        e.currentTarget.classList.add("active");
        const section = e.currentTarget.getAttribute("data-section");
        if (section) {
          document.getElementById(section)?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        sidebar?.classList.remove("open");
        overlay?.classList.remove("show");
      });
    });
  }

  // ---- Loading State ----
  function showLoadingState() {
    document.querySelectorAll(".kpi-value").forEach((el) => {
      el.innerHTML = '<div class="skeleton skeleton-value"></div>';
    });
  }

  // ---- Load All Dashboard Data ----
  async function loadDashboardData(filters) {
    try {
      // Pass null to KPI/employee RPCs — they auto-detect the latest order date
      const [kpis, employeeReport, orders, simTypes, destSales, topProducts] =
        await Promise.all([
          API.fetchKPIs(null),
          API.fetchEmployeeSalesReport(null),
          API.fetchOrders(filters),
          API.fetchSIMTypeBreakdown(filters),
          API.fetchDestinationSales(filters),
          API.fetchTopProducts(filters),
        ]);

      // Cache orders for table
      ordersCache = orders;

      // Apply client-side SIM mode filter if set
      if (filters.simMode && filters.simMode !== "all") {
        const mode = parseInt(filters.simMode);
        ordersCache = orders.filter((o) => o.simMode === mode);
      }

      // Build trends from orders
      const trends = {};
      orders.forEach((o) => {
        const date = (o.order_date_time || "").split("T")[0];
        if (!date) return;
        if (!trends[date]) trends[date] = { sales: 0, revenue: 0 };
        trends[date].sales += 1;
        trends[date].revenue += o.revenue;
      });

      // Render KPIs
      renderKPIs(kpis, orders);

      // Render Charts
      Charts.renderRevenueTrend("chart-revenue-trend", trends);
      Charts.renderSIMTypeChart("chart-sim-types", simTypes);
      Charts.renderDestinationChart("chart-destinations", destSales);
      Charts.renderEmployeeChart("chart-employees", employeeReport);
      Charts.renderTopProducts("chart-top-products", topProducts);

      // Render Table
      renderTable();

      showToast("Dashboard updated", "success");
    } catch (error) {
      console.error("Dashboard load error:", error);
      showToast("Failed to load data: " + error.message, "error");
    }
  }

  // ---- KPI Rendering ----
  function renderKPIs(kpis, orders) {
    animateCounter("kpi-today-sales", kpis.todaySales, false);
    animateCounter("kpi-today-revenue", kpis.todayRevenue, true);
    animateCounter("kpi-mtd-sales", kpis.mtdSales, false);
    animateCounter("kpi-mtd-revenue", kpis.mtdRevenue, true);

    // Update KPI labels to show the report date
    if (kpis.reportDate) {
      const d = new Date(kpis.reportDate);
      const dateStr = d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
      const monthStr = d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
      const todayLabel1 = document.querySelector("#kpi-today-sales")?.closest(".kpi-card")?.querySelector(".kpi-label");
      const todayLabel2 = document.querySelector("#kpi-today-revenue")?.closest(".kpi-card")?.querySelector(".kpi-label");
      const mtdLabel1 = document.querySelector("#kpi-mtd-sales")?.closest(".kpi-card")?.querySelector(".kpi-label");
      const mtdLabel2 = document.querySelector("#kpi-mtd-revenue")?.closest(".kpi-card")?.querySelector(".kpi-label");
      if (todayLabel1) todayLabel1.textContent = `Sales on ${dateStr}`;
      if (todayLabel2) todayLabel2.textContent = `Revenue on ${dateStr}`;
      if (mtdLabel1) mtdLabel1.textContent = `Sales in ${monthStr}`;
      if (mtdLabel2) mtdLabel2.textContent = `Revenue in ${monthStr}`;
    }

    // Total orders in current filter range
    const totalOrders = orders.length;
    const totalRevenue = orders.reduce((s, o) => s + o.revenue, 0);

    const totalOrdersEl = document.getElementById("kpi-total-orders");
    const totalRevenueEl = document.getElementById("kpi-total-revenue");
    if (totalOrdersEl) animateCounter("kpi-total-orders", totalOrders, false);
    if (totalRevenueEl) animateCounter("kpi-total-revenue", totalRevenue, true);
  }

  function animateCounter(elementId, target, isCurrency) {
    const el = document.getElementById(elementId);
    if (!el) return;

    const duration = 1200;
    const startTime = performance.now();

    function update(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const currentValue = Math.floor(target * eased);

      if (isCurrency) {
        el.textContent = "₹" + currentValue.toLocaleString("en-IN");
      } else {
        el.textContent = currentValue.toLocaleString("en-IN");
      }

      if (progress < 1) requestAnimationFrame(update);
    }

    requestAnimationFrame(update);
  }

  // ---- Table ----
  function renderTable() {
    const tbody = document.getElementById("sales-table-body");
    if (!tbody) return;

    let data = [...ordersCache];

    // Search
    if (searchQuery) {
      data = data.filter((row) =>
        Object.values(row).some((val) => String(val).toLowerCase().includes(searchQuery))
      );
    }

    // Sort
    data.sort((a, b) => {
      let valA = a[sortColumn] ?? "";
      let valB = b[sortColumn] ?? "";
      if (sortColumn === "revenue" || sortColumn === "amount") {
        valA = parseFloat(valA) || 0;
        valB = parseFloat(valB) || 0;
      }
      if (valA < valB) return sortDirection === "asc" ? -1 : 1;
      if (valA > valB) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });

    // Paginate
    const totalRows = data.length;
    const totalPages = Math.ceil(totalRows / rowsPerPage);
    const start = (currentPage - 1) * rowsPerPage;
    const pageData = data.slice(start, start + rowsPerPage);

    tbody.innerHTML = "";
    if (pageData.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="empty-state">
            <div class="empty-icon">📋</div>
            <p>No orders found</p>
            <div class="empty-hint">Try adjusting your filters</div>
          </td>
        </tr>`;
      renderPagination(0, 0);
      return;
    }

    pageData.forEach((o) => {
      const date = o.order_date_time
        ? new Date(o.order_date_time).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : "—";
      const simClass = o.simMode === 2 ? "esim" : "plastic";

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${date}</td>
        <td title="${o.productName}">${truncate(o.productName, 35)}</td>
        <td><span class="sim-chip ${simClass}">${o.simType}</span></td>
        <td>${o.staffName}</td>
        <td>₹${o.revenue.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
        <td>₹${(o.discount_amount || 0).toLocaleString("en-IN")}</td>
        <td>#${o.order_no}</td>
      `;
      tbody.appendChild(tr);
    });

    renderPagination(totalRows, totalPages);
    updateSortHeaders();
  }

  function truncate(str, max) {
    return str && str.length > max ? str.substring(0, max) + "…" : str || "—";
  }

  function renderPagination(totalRows, totalPages) {
    const pageInfo = document.getElementById("page-info");
    const paginationBtns = document.getElementById("pagination-btns");

    if (pageInfo) {
      if (totalRows === 0) {
        pageInfo.textContent = "No records";
      } else {
        const s = (currentPage - 1) * rowsPerPage + 1;
        const e = Math.min(currentPage * rowsPerPage, totalRows);
        pageInfo.textContent = `Showing ${s}–${e} of ${totalRows} orders`;
      }
    }

    if (paginationBtns) {
      paginationBtns.innerHTML = "";
      if (totalPages <= 1) return;

      const prevBtn = makePageBtn("‹", currentPage > 1, () => { currentPage--; renderTable(); });
      paginationBtns.appendChild(prevBtn);

      const startPage = Math.max(1, currentPage - 2);
      const endPage = Math.min(totalPages, startPage + 4);
      for (let i = startPage; i <= endPage; i++) {
        const btn = makePageBtn(i, true, () => { currentPage = i; renderTable(); });
        if (i === currentPage) btn.classList.add("active");
        paginationBtns.appendChild(btn);
      }

      const nextBtn = makePageBtn("›", currentPage < totalPages, () => { currentPage++; renderTable(); });
      paginationBtns.appendChild(nextBtn);
    }
  }

  function makePageBtn(label, enabled, onClick) {
    const btn = document.createElement("button");
    btn.className = "page-btn";
    btn.textContent = label;
    btn.disabled = !enabled;
    if (enabled) btn.addEventListener("click", onClick);
    return btn;
  }

  function updateSortHeaders() {
    document.querySelectorAll(".data-table th[data-sort]").forEach((th) => {
      th.classList.remove("sorted");
      const icon = th.querySelector(".sort-icon");
      if (icon) icon.textContent = "↕";
      if (th.getAttribute("data-sort") === sortColumn) {
        th.classList.add("sorted");
        if (icon) icon.textContent = sortDirection === "asc" ? "↑" : "↓";
      }
    });
  }

  function setupTableSort() {
    document.querySelectorAll(".data-table th[data-sort]").forEach((th) => {
      th.addEventListener("click", () => {
        const col = th.getAttribute("data-sort");
        if (sortColumn === col) {
          sortDirection = sortDirection === "asc" ? "desc" : "asc";
        } else {
          sortColumn = col;
          sortDirection = "desc";
        }
        currentPage = 1;
        renderTable();
      });
    });
  }

  // ---- Toast ----
  function showToast(message, type = "success") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    const icons = { success: "✓", error: "✕", warning: "⚠" };
    toast.innerHTML = `<span>${icons[type] || "ℹ"}</span> ${message}`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(100%)";
      toast.style.transition = "all 0.3s ease-out";
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  return { init, setupTableSort };
})();

// ---- Boot ----
document.addEventListener("DOMContentLoaded", () => {
  App.init();
  App.setupTableSort();
});
