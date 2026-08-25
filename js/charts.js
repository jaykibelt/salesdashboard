// ============================================
// Chart.js Chart Rendering
// ============================================

const Charts = (() => {
  const chartInstances = {};

  const palette = {
    green: "#6fcf8e",
    teal: "#5ca5a5",
    gold: "#e8b84a",
    blue: "#5da3d9",
    purple: "#c77dba",
    red: "#e06060",
    sage: "#8bb8a0",
  };
  const paletteArray = Object.values(palette);

  const defaultOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: "#a0b5a8",
          font: { family: "'Outfit', sans-serif", size: 12, weight: 400 },
          padding: 16,
          usePointStyle: true,
          pointStyleWidth: 8,
        },
      },
      tooltip: {
        backgroundColor: "rgba(22, 32, 25, 0.95)",
        titleColor: "#e8f0eb",
        bodyColor: "#a0b5a8",
        borderColor: "rgba(111, 207, 142, 0.15)",
        borderWidth: 1,
        cornerRadius: 10,
        padding: 12,
        titleFont: { family: "'Inter', sans-serif", weight: 600, size: 13 },
        bodyFont: { family: "'Outfit', sans-serif", size: 12 },
        displayColors: true,
        boxPadding: 4,
      },
    },
  };

  function getAxisDefaults() {
    return {
      x: {
        grid: { color: "rgba(255,255,255,0.04)", drawBorder: false },
        ticks: { color: "#6b8574", font: { family: "'Outfit', sans-serif", size: 11 }, maxTicksLimit: 10 },
        border: { display: false },
      },
      y: {
        grid: { color: "rgba(255,255,255,0.04)", drawBorder: false },
        ticks: { color: "#6b8574", font: { family: "'Outfit', sans-serif", size: 11 }, maxTicksLimit: 6 },
        border: { display: false },
        beginAtZero: true,
      },
    };
  }

  function destroyChart(id) {
    if (chartInstances[id]) { chartInstances[id].destroy(); delete chartInstances[id]; }
  }

  // ---- Revenue Trend Line ----
  function renderRevenueTrend(canvasId, trendData) {
    destroyChart(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    const labels = Object.keys(trendData).sort();
    const revenueValues = labels.map((d) => trendData[d].revenue);
    const salesValues = labels.map((d) => trendData[d].sales);

    const formattedLabels = labels.map((d) => {
      const date = new Date(d);
      return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    });

    chartInstances[canvasId] = new Chart(ctx, {
      type: "line",
      data: {
        labels: formattedLabels,
        datasets: [
          {
            label: "Revenue (₹)",
            data: revenueValues,
            borderColor: palette.green,
            backgroundColor: createGradient(ctx, palette.green),
            borderWidth: 2.5,
            fill: true,
            tension: 0.4,
            pointRadius: 0,
            pointHoverRadius: 6,
            pointHoverBackgroundColor: palette.green,
            pointHoverBorderColor: "#162019",
            pointHoverBorderWidth: 3,
          },
          {
            label: "Orders",
            data: salesValues,
            borderColor: palette.teal,
            backgroundColor: "transparent",
            borderWidth: 2,
            borderDash: [5, 5],
            fill: false,
            tension: 0.4,
            pointRadius: 0,
            pointHoverRadius: 5,
            pointHoverBackgroundColor: palette.teal,
            yAxisID: "y1",
          },
        ],
      },
      options: {
        ...defaultOptions,
        interaction: { mode: "index", intersect: false },
        scales: {
          ...getAxisDefaults(),
          y: {
            ...getAxisDefaults().y,
            ticks: { ...getAxisDefaults().y.ticks, callback: (v) => "₹" + formatNumber(v) },
          },
          y1: {
            ...getAxisDefaults().y,
            position: "right",
            grid: { drawOnChartArea: false },
          },
        },
        plugins: { ...defaultOptions.plugins, legend: { ...defaultOptions.plugins.legend, position: "top" } },
      },
    });
  }

  // ---- SIM Type Doughnut ----
  function renderSIMTypeChart(canvasId, breakdownData) {
    destroyChart(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    const labels = Object.keys(breakdownData);
    const values = Object.values(breakdownData);
    const colors = [palette.blue, palette.green, palette.purple, palette.gold];

    chartInstances[canvasId] = new Chart(ctx, {
      type: "doughnut",
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: colors.slice(0, labels.length),
          borderColor: "rgba(22, 32, 25, 0.8)",
          borderWidth: 3,
          hoverOffset: 8,
        }],
      },
      options: {
        ...defaultOptions,
        cutout: "68%",
        plugins: { ...defaultOptions.plugins, legend: { ...defaultOptions.plugins.legend, position: "bottom" } },
      },
    });
  }

  // ---- Destination Sales Bar ----
  function renderDestinationChart(canvasId, destData) {
    destroyChart(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    const labels = Object.keys(destData);
    const salesValues = labels.map((r) => destData[r].sales);
    const revenueValues = labels.map((r) => destData[r].revenue);

    chartInstances[canvasId] = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Orders",
            data: salesValues,
            backgroundColor: hexToRgba(palette.green, 0.7),
            borderColor: palette.green,
            borderWidth: 1,
            borderRadius: 6,
            barPercentage: 0.6,
          },
          {
            label: "Revenue (₹)",
            data: revenueValues,
            backgroundColor: hexToRgba(palette.teal, 0.7),
            borderColor: palette.teal,
            borderWidth: 1,
            borderRadius: 6,
            barPercentage: 0.6,
            yAxisID: "y1",
          },
        ],
      },
      options: {
        ...defaultOptions,
        scales: {
          ...getAxisDefaults(),
          y1: {
            ...getAxisDefaults().y,
            position: "right",
            grid: { drawOnChartArea: false },
            ticks: { ...getAxisDefaults().y.ticks, callback: (v) => "₹" + formatNumber(v) },
          },
        },
      },
    });
  }

  // ---- Employee Performance (from RPC) ----
  function renderEmployeeChart(canvasId, employeeData) {
    destroyChart(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    if (!employeeData || employeeData.length === 0) {
      // Show empty state
      return;
    }

    // Sort by MTD sales descending, take top 10
    const sorted = [...employeeData].sort((a, b) => (b.md_sales || 0) - (a.md_sales || 0)).slice(0, 10);
    const labels = sorted.map((e) => e.employee_name?.trim() || "Unknown");
    const mtdSales = sorted.map((e) => e.md_sales || 0);
    const todaySales = sorted.map((e) => e.td_sales || 0);

    chartInstances[canvasId] = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "MTD Sales",
            data: mtdSales,
            backgroundColor: paletteArray.slice(0, labels.length).map((c) => hexToRgba(c, 0.65)),
            borderColor: paletteArray.slice(0, labels.length),
            borderWidth: 1,
            borderRadius: 6,
            barPercentage: 0.55,
          },
          {
            label: "Today Sales",
            data: todaySales,
            backgroundColor: hexToRgba(palette.gold, 0.6),
            borderColor: palette.gold,
            borderWidth: 1,
            borderRadius: 6,
            barPercentage: 0.55,
          },
        ],
      },
      options: {
        ...defaultOptions,
        indexAxis: "y",
        scales: {
          x: { ...getAxisDefaults().x, beginAtZero: true },
          y: { ...getAxisDefaults().y, grid: { display: false } },
        },
      },
    });
  }

  // ---- Top Products ----
  function renderTopProducts(canvasId, productData) {
    destroyChart(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    const labels = Object.keys(productData).map((l) => l.length > 30 ? l.substring(0, 30) + "…" : l);
    const salesValues = Object.values(productData).map((p) => p.sales);

    chartInstances[canvasId] = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [{
          label: "Orders",
          data: salesValues,
          backgroundColor: hexToRgba(palette.green, 0.5),
          borderColor: palette.green,
          borderWidth: 1,
          borderRadius: 6,
          barPercentage: 0.5,
        }],
      },
      options: {
        ...defaultOptions,
        indexAxis: "y",
        scales: {
          x: { ...getAxisDefaults().x, beginAtZero: true },
          y: { ...getAxisDefaults().y, grid: { display: false } },
        },
        plugins: { ...defaultOptions.plugins, legend: { display: false } },
      },
    });
  }

  // ---- Helpers ----
  function createGradient(ctx, color) {
    const canvas = ctx instanceof HTMLCanvasElement ? ctx : ctx.canvas;
    const context = canvas.getContext("2d");
    const gradient = context.createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, hexToRgba(color, 0.25));
    gradient.addColorStop(1, hexToRgba(color, 0));
    return gradient;
  }

  function hexToRgba(hex, alpha) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function formatNumber(num) {
    if (num >= 100000) return (num / 100000).toFixed(1) + "L";
    if (num >= 1000) return (num / 1000).toFixed(1) + "K";
    return num.toString();
  }

  function destroyAll() {
    Object.keys(chartInstances).forEach(destroyChart);
  }

  return {
    renderRevenueTrend,
    renderSIMTypeChart,
    renderDestinationChart,
    renderEmployeeChart,
    renderTopProducts,
    destroyAll,
  };
})();
