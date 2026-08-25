// ============================================
// Supabase REST API Layer
// ============================================
// Fetches data from orders, products, users, destinations tables
// and uses RPC functions (kpi_metrics, employee_sales_report).

const API = (() => {
  const config = window.SUPABASE_CONFIG;

  function isConfigured() {
    return config.url && config.anonKey;
  }

  function getHeaders() {
    return {
      apikey: config.anonKey,
      Authorization: `Bearer ${config.anonKey}`,
      "Content-Type": "application/json",
    };
  }

  // ---- Generic REST fetch (with pagination to get ALL rows) ----
  async function fetchTable(table, queryParams = "", fetchAll = true) {
    const batchSize = 1000;

    if (!fetchAll) {
      // Single request (for small lookups)
      const url = `${config.url}/rest/v1/${table}${queryParams ? "?" + queryParams : ""}`;
      const response = await fetch(url, { headers: getHeaders() });
      if (!response.ok) throw new Error(`API ${response.status}: ${response.statusText}`);
      return await response.json();
    }

    // Paginated fetch — get all rows in batches
    let allRows = [];
    let offset = 0;
    let hasMore = true;

    while (hasMore) {
      const separator = queryParams ? "&" : "";
      const paginationParams = `${queryParams}${separator}limit=${batchSize}&offset=${offset}`;
      const url = `${config.url}/rest/v1/${table}?${paginationParams}`;
      const response = await fetch(url, { headers: getHeaders() });
      if (!response.ok) throw new Error(`API ${response.status}: ${response.statusText}`);
      const batch = await response.json();
      allRows = allRows.concat(batch);

      if (batch.length < batchSize) {
        hasMore = false; // Last batch — no more rows
      } else {
        offset += batchSize;
      }
    }

    return allRows;
  }

  // ---- Generic RPC call ----
  async function callRPC(functionName, params = {}) {
    const url = `${config.url}/rest/v1/rpc/${functionName}`;
    const response = await fetch(url, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(params),
    });
    if (!response.ok) throw new Error(`RPC ${response.status}: ${response.statusText}`);
    return await response.json();
  }

  // ---- Caches ----
  let productsCache = null;
  let staffCache = null;
  let destinationsCache = null;

  async function getProducts() {
    if (!productsCache) {
      productsCache = await fetchTable("products");
    }
    return productsCache;
  }

  async function getStaff() {
    if (!staffCache) {
      const users = await fetchTable("users", "user_role=eq.2");
      staffCache = {};
      users.forEach((u) => (staffCache[u.user_id] = u.name.trim()));
    }
    return staffCache;
  }

  async function getDestinations() {
    if (!destinationsCache) {
      const dests = await fetchTable("destinations");
      destinationsCache = {};
      dests.forEach((d) => (destinationsCache[d.destination_id] = d.destination_name));
    }
    return destinationsCache;
  }

  // ---- Build product lookup ----
  async function getProductMap() {
    const products = await getProducts();
    const map = {};
    products.forEach((p) => (map[p.prod_id] = p));
    return map;
  }

  // ---- Auto-detect latest order date ----
  let latestOrderDate = null;

  async function getLatestOrderDate() {
    if (!latestOrderDate) {
      try {
        const result = await fetchTable("orders", "select=order_date_time&order=order_date_time.desc&limit=1", false);
        if (result && result.length > 0) {
          latestOrderDate = result[0].order_date_time.split("T")[0];
        }
      } catch (e) {
        console.warn("Could not detect latest order date:", e.message);
      }
    }
    return latestOrderDate || new Date().toISOString().split("T")[0];
  }

  // ---- KPIs (from RPC) ----
  async function fetchKPIs(reportDate) {
    try {
      // Use the latest order date so KPIs show real data
      const date = reportDate || await getLatestOrderDate();
      const raw = await callRPC("kpi_metrics", { report_date: date });
      // Supabase RPCs can return an array or a single object
      const data = Array.isArray(raw) ? raw[0] : raw;
      if (!data) throw new Error("Empty KPI response");
      return {
        todaySales: data.today_sales || 0,
        todayRevenue: data.today_revenue || 0,
        mtdSales: data.mtd_sales || 0,
        mtdRevenue: data.mtd_revenue || 0,
        reportDate: date,
      };
    } catch (error) {
      console.warn("KPI fetch failed:", error.message);
      return { todaySales: 0, todayRevenue: 0, mtdSales: 0, mtdRevenue: 0, reportDate: "" };
    }
  }

  // ---- Employee Sales Report (from RPC) ----
  async function fetchEmployeeSalesReport(reportDate) {
    try {
      // Use the latest order date so employee data is populated
      const date = reportDate || await getLatestOrderDate();
      const data = await callRPC("employee_sales_report", { report_date: date });
      return data || [];
    } catch (error) {
      console.warn("Employee report fetch failed:", error.message);
      return [];
    }
  }

  // ---- Orders (with product + staff join) ----
  async function fetchOrders(filters = {}) {
    try {
      const params = [];
      if (filters.dateFrom) params.push(`order_date_time=gte.${filters.dateFrom}`);
      if (filters.dateTo) params.push(`order_date_time=lte.${filters.dateTo}`);
      if (filters.staffId && filters.staffId !== "all") params.push(`created_by=eq.${filters.staffId}`);
      params.push("order=order_date_time.desc");
      if (filters.limit) params.push(`limit=${filters.limit}`);

      const orders = await fetchTable("orders", params.join("&"));
      const productMap = await getProductMap();
      const staffMap = await getStaff();

      // Enrich orders with product & staff names
      return orders.map((o) => {
        const product = productMap[o.product_id] || {};
        return {
          ...o,
          productName: product.productName || `Product #${o.product_id}`,
          simMode: product.simMode,
          simType: config.simModes[product.simMode] || "Unknown",
          validity: product.validity,
          destinations: product.coverageDestinations || "",
          staffName: staffMap[o.created_by] || `Staff #${o.created_by}`,
          revenue: (o.amount || 0) - (o.discount_amount || 0),
        };
      });
    } catch (error) {
      console.warn("Orders fetch failed:", error.message);
      return [];
    }
  }

  // ---- Daily Sales Trend ----
  async function fetchDailyTrends(filters = {}) {
    const orders = await fetchOrders(filters);
    const trendMap = {};
    orders.forEach((o) => {
      const date = (o.order_date_time || "").split("T")[0];
      if (!date) return;
      if (!trendMap[date]) trendMap[date] = { sales: 0, revenue: 0 };
      trendMap[date].sales += 1;
      trendMap[date].revenue += o.revenue;
    });
    return trendMap;
  }

  // ---- SIM Type Breakdown ----
  async function fetchSIMTypeBreakdown(filters = {}) {
    const orders = await fetchOrders(filters);
    const breakdown = {};
    orders.forEach((o) => {
      const type = o.simType || "Unknown";
      breakdown[type] = (breakdown[type] || 0) + 1;
    });
    return breakdown;
  }

  // ---- Destination (region) Sales ----
  async function fetchDestinationSales(filters = {}) {
    const orders = await fetchOrders(filters);
    const destMap = await getDestinations();
    const regionSales = {};

    orders.forEach((o) => {
      const dests = (o.destinations || "").split(",").filter(Boolean);
      const primaryDest = dests[0] || "Unknown";
      const destName = destMap[primaryDest] || primaryDest;

      if (!regionSales[destName]) regionSales[destName] = { sales: 0, revenue: 0 };
      regionSales[destName].sales += 1;
      regionSales[destName].revenue += o.revenue;
    });

    // Sort by sales descending and take top 10
    return Object.fromEntries(
      Object.entries(regionSales)
        .sort((a, b) => b[1].sales - a[1].sales)
        .slice(0, 10)
    );
  }

  // ---- Top Products ----
  async function fetchTopProducts(filters = {}) {
    const orders = await fetchOrders(filters);
    const productMap = {};
    orders.forEach((o) => {
      const name = o.productName || "Unknown";
      if (!productMap[name]) productMap[name] = { sales: 0, revenue: 0 };
      productMap[name].sales += 1;
      productMap[name].revenue += o.revenue;
    });
    return Object.fromEntries(
      Object.entries(productMap)
        .sort((a, b) => b[1].sales - a[1].sales)
        .slice(0, 10)
    );
  }

  // ---- Staff list for filters ----
  async function fetchStaffList() {
    try {
      const staff = await getStaff();
      return Object.entries(staff).map(([id, name]) => ({ id, name }));
    } catch (error) {
      console.warn("Staff list fetch failed:", error.message);
      return [];
    }
  }

  return {
    isConfigured,
    fetchKPIs,
    fetchEmployeeSalesReport,
    fetchOrders,
    fetchDailyTrends,
    fetchSIMTypeBreakdown,
    fetchDestinationSales,
    fetchTopProducts,
    fetchStaffList,
    getProducts,
    getStaff,
    getDestinations,
  };
})();
