let salesTrendChartInstance = null;
let categoryChartInstance = null;

function updateDashboard() {
  const products = db.getProducts();
  const transactions = db.getTransactions().filter(tx => tx.status === "completed");
  const customers = db.getCustomers();
  const settings = db.getSettings();
  const exchangeRate = settings.exchangeRate || 4100;

  // 1. Calculate Metrics
  const totalRevenueUSD = transactions.reduce((acc, tx) => acc + tx.total, 0);
  const totalRevenueKHR = totalRevenueUSD * exchangeRate;
  
  const totalSalesCount = transactions.length;
  
  const lowStockCount = products.filter(p => p.stockQty <= p.alertQty).length;
  const activeCustomersCount = customers.length;

  // 2. Render Metric Values
  document.getElementById("db-revenue-usd").textContent = `$${totalRevenueUSD.toFixed(2)}`;
  document.getElementById("db-revenue-khr").textContent = `${formatKHR(totalRevenueKHR)} ៛`;
  document.getElementById("db-sales-count").textContent = totalSalesCount;
  document.getElementById("db-low-stock").textContent = lowStockCount;
  document.getElementById("db-active-customers").textContent = activeCustomersCount;

  // 3. Render Low Stock Alerts banner
  const alertContainer = document.getElementById("db-stock-alert-banner");
  if (alertContainer) {
    if (lowStockCount > 0) {
      alertContainer.style.display = "flex";
      alertContainer.querySelector(".alert-message").textContent = t("lowStockWarning", { count: lowStockCount });
    } else {
      alertContainer.style.display = "none";
    }
  }

  // 4. Render Tables
  renderDashboardRecentSales(transactions);
  renderDashboardTopProducts(products, transactions);

  // 5. Draw Charts
  drawSalesTrendChart(transactions);
  drawCategoryChart(transactions);
}

// Format Cambodian Riel
function formatKHR(amount) {
  return Math.round(amount).toLocaleString();
}

function renderDashboardRecentSales(transactions) {
  const tbody = document.getElementById("db-recent-sales-tbody");
  if (!tbody) return;

  tbody.innerHTML = "";
  
  // Sort by date desc and take top 5
  const recent = [...transactions]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);

  if (recent.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-center" data-translate="noData">${t("noData")}</td></tr>`;
    return;
  }

  const customers = db.getCustomers();

  recent.forEach(tx => {
    const customer = tx.customerId ? customers.find(c => c.id === tx.customerId) : null;
    const customerName = customer ? customer.name : (currentLang === "kh" ? "ភ្ញៀវទូទៅ" : "Walk-in");
    const dateFormatted = new Date(tx.date).toLocaleDateString(currentLang === "kh" ? "km-KH" : "en-US", {
      month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
    });

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${tx.id}</strong></td>
      <td>${customerName}</td>
      <td>${dateFormatted}</td>
      <td><span class="text-success font-semibold">$${tx.total.toFixed(2)}</span></td>
      <td><span class="badge badge-success">${currentLang === "kh" ? "ជោគជ័យ" : "Success"}</span></td>
    `;
    tbody.appendChild(tr);
  });
}

function renderDashboardTopProducts(products, transactions) {
  const tbody = document.getElementById("db-top-products-tbody");
  if (!tbody) return;

  tbody.innerHTML = "";

  // Aggregate quantities sold per product
  const productSales = {};
  transactions.forEach(tx => {
    tx.items.forEach(item => {
      productSales[item.productId] = (productSales[item.productId] || 0) + item.qty;
    });
  });

  // Map to list and sort
  const topProducts = Object.entries(productSales)
    .map(([id, qty]) => {
      const prod = products.find(p => p.id === id);
      return {
        id,
        qty,
        name: prod ? prod.name : (currentLang === "kh" ? "ផលិតផលលុបចោល" : "Deleted Product"),
        price: prod ? prod.sellingPrice : 0,
        category: prod ? prod.category : ""
      };
    })
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  if (topProducts.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="text-center" data-translate="noData">${t("noData")}</td></tr>`;
    return;
  }

  topProducts.forEach((item, index) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${index + 1}</td>
      <td><strong>${item.name}</strong><br><small class="text-muted">${item.category}</small></td>
      <td>${item.qty}</td>
      <td>$${item.price.toFixed(2)}</td>
    `;
    tbody.appendChild(tr);
  });
}

function drawSalesTrendChart(transactions) {
  const ctx = document.getElementById("salesTrendChart");
  if (!ctx) return;

  // Group sales by day for the last 7 days
  const labels = [];
  const data = [];
  const now = new Date();

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(now.getDate() - i);
    const dateLabel = d.toLocaleDateString(currentLang === "kh" ? "km-KH" : "en-US", { month: "short", day: "numeric" });
    labels.push(dateLabel);

    // Sum sales for this day
    const startOfDay = new Date(d);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(d);
    endOfDay.setHours(23, 59, 59, 999);

    const dayTotal = transactions
      .filter(tx => {
        const txDate = new Date(tx.date);
        return txDate >= startOfDay && txDate <= endOfDay;
      })
      .reduce((sum, tx) => sum + tx.total, 0);

    data.push(parseFloat(dayTotal.toFixed(2)));
  }

  if (salesTrendChartInstance) {
    salesTrendChartInstance.destroy();
  }

  // Create chart
  salesTrendChartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels: labels,
      datasets: [{
        label: currentLang === "kh" ? "ការលក់ ($)" : "Sales ($)",
        data: data,
        borderColor: "#10b981", // Emerald
        backgroundColor: "rgba(16, 185, 129, 0.1)",
        borderWidth: 3,
        fill: true,
        tension: 0.4,
        pointBackgroundColor: "#10b981",
        pointBorderColor: "#fff",
        pointHoverRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          beginAtZero: true,
          grid: { color: "rgba(255, 255, 255, 0.05)" },
          ticks: { color: "rgba(255, 255, 255, 0.6)" }
        },
        x: {
          grid: { display: false },
          ticks: { color: "rgba(255, 255, 255, 0.6)" }
        }
      }
    }
  });
}

function drawCategoryChart(transactions) {
  const ctx = document.getElementById("categoryChart");
  if (!ctx) return;

  const categories = {};
  transactions.forEach(tx => {
    tx.items.forEach(item => {
      const cat = item.category || "Other";
      categories[cat] = (categories[cat] || 0) + item.total;
    });
  });

  const labels = Object.keys(categories);
  const data = Object.values(categories).map(val => parseFloat(val.toFixed(2)));

  if (categoryChartInstance) {
    categoryChartInstance.destroy();
  }

  if (labels.length === 0) {
    // Write placeholder text if no data
    const parent = ctx.parentElement;
    // We don't want to break the chart element, we just draw empty datasets
    labels.push(currentLang === "kh" ? "គ្មានទិន្នន័យ" : "No Data");
    data.push(1);
  }

  categoryChartInstance = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: labels,
      datasets: [{
        data: data,
        backgroundColor: [
          "#6366f1", // Indigo
          "#10b981", // Emerald
          "#f59e0b", // Amber
          "#ef4444", // Red
          "#8b5cf6", // Purple
          "#ec4899"  // Pink
        ],
        borderWidth: 1,
        borderColor: "rgba(30, 41, 59, 0.8)"
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "right",
          labels: { color: "rgba(255, 255, 255, 0.8)" }
        }
      },
      cutout: "70%"
    }
  });
}
