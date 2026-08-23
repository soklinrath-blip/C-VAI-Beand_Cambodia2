

function getCustomerNameById(customerId, defaultName = "Walk-in") {
  if (!customerId) return defaultName;

  if (customerId.startsWith("c-")) {
    const customers = db.getCustomers();
    const customer = customers.find(c => c.id === customerId.substring(2));
    return customer ? customer.name : defaultName;
  } else if (customerId.startsWith("d-")) {
    const distributors = db.getDistributors();
    const dist = distributors.find(d => d.id === customerId.substring(2));
    return dist ? dist.name : defaultName;
  } else {
    // Legacy support
    const customers = db.getCustomers();
    const customer = customers.find(c => c.id === customerId);
    return customer ? customer.name : defaultName;
  }
}

function renderReports() {
  const transactions = db.getTransactions();
  const tbody = document.getElementById("reports-tbody");
  if (!tbody) return;

  tbody.innerHTML = "";

  const startDateVal = document.getElementById("report-start-date").value;
  const endDateVal = document.getElementById("report-end-date").value;
  const searchQuery = document.getElementById("report-search").value.toLowerCase().trim();

  // Parse filters
  const startOfDay = startDateVal ? new Date(startDateVal + "T00:00:00") : null;
  const endOfDay = endDateVal ? new Date(endDateVal + "T23:59:59") : null;

  const filtered = transactions.filter(tx => {
    const txDate = new Date(tx.date);
    
    const matchesStartDate = !startOfDay || txDate >= startOfDay;
    const matchesEndDate = !endOfDay || txDate <= endOfDay;
    
    const custName = getCustomerNameById(tx.customerId, currentLang === "kh" ? "ភ្ញៀវទូទៅ" : "walk-in").toLowerCase();
    const matchesSearch = tx.id.toLowerCase().includes(searchQuery) || custName.includes(searchQuery);

    return matchesStartDate && matchesEndDate && matchesSearch;
  });

  // Display totals for filtered transactions
  updateReportsSummary(filtered);

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center" data-translate="noData">${t("noData")}</td></tr>`;
    return;
  }

  // Sort desc
  const sorted = [...filtered].sort((a, b) => new Date(b.date) - new Date(a.date));

  sorted.forEach(tx => {
    const customerName = getCustomerNameById(tx.customerId, currentLang === "kh" ? "ភ្ញៀវទូទៅ" : "Walk-in");
    
    const dateFormatted = new Date(tx.date).toLocaleDateString(currentLang === "kh" ? "km-KH" : "en-US", {
      year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
    });

    const isRefunded = tx.status === "refunded";
    const statusText = isRefunded 
      ? (currentLang === "kh" ? "បានបង្វិលប្រាក់" : "Refunded") 
      : (currentLang === "kh" ? "ជោគជ័យ" : "Success");
    const statusBadge = isRefunded ? "badge-danger" : "badge-success";

    // Payment Status rendering
    const isUnpaid = tx.paymentStatus === "unpaid";
    const paymentStatusText = isUnpaid 
      ? (currentLang === "kh" ? "មិនទាន់ទូទាត់" : "Unpaid") 
      : (currentLang === "kh" ? "បានទូទាត់" : "Paid");
    const paymentStatusBadge = isUnpaid ? "badge-danger" : "badge-success";

    // Find associated delivery if exists
    const deliveries = db.getDeliveries();
    const del = deliveries.find(d => d.transactionId === tx.id);

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${tx.id}</strong></td>
      <td>${dateFormatted}</td>
      <td>${customerName}</td>
      <td><strong>$${tx.total.toFixed(2)}</strong></td>
      <td>${formatKHR(tx.total * tx.exchangeRate)} ៛</td>
      <td><span class="badge ${paymentStatusBadge}">${paymentStatusText}</span></td>
      <td><span class="badge ${statusBadge}">${statusText}</span></td>
      <td>
        <div class="table-actions">
          <button class="btn btn-icon btn-secondary" onclick="reprintReceipt('${tx.id}')" title="${t("viewReceipt")}">
            <i class="fas fa-print"></i>
          </button>
          ${del ? `
            <button class="btn btn-icon btn-success" onclick="printDeliverySlip('${del.id}')" title="${t("printDeliverySlip")}">
              <i class="fas fa-truck-loading"></i>
            </button>
          ` : ""}
          ${!isRefunded && isUnpaid ? `
            <button class="btn btn-icon btn-success" onclick="collectTransactionPayment('${tx.id}')" title="${t("collectPayment")}">
              <i class="fas fa-check-double"></i>
            </button>
          ` : ""}
          ${!isRefunded ? `
            <button class="btn btn-icon btn-danger" onclick="refundTransaction('${tx.id}')" title="${t("refund")}">
              <i class="fas fa-undo"></i>
            </button>
          ` : ""}
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function updateReportsSummary(filteredTxs) {
  const activeTxs = filteredTxs.filter(tx => tx.status === "completed");
  const totalRevenue = activeTxs.reduce((sum, tx) => sum + tx.total, 0);
  const totalSalesCount = activeTxs.length;
  
  const refundCount = filteredTxs.filter(tx => tx.status === "refunded").length;

  const revEl = document.getElementById("report-summary-revenue");
  const cntEl = document.getElementById("report-summary-count");
  const refEl = document.getElementById("report-summary-refunds");

  if (revEl) revEl.textContent = `$${totalRevenue.toFixed(2)}`;
  if (cntEl) cntEl.textContent = totalSalesCount;
  if (refEl) refEl.textContent = refundCount;
}

// Reprint receipt modal
function reprintReceipt(id) {
  const transactions = db.getTransactions();
  const tx = transactions.find(t => t.id === id);
  if (tx) {
    renderReceiptModal(tx);
  }
}

// Record payment for unpaid/COD transaction
function collectTransactionPayment(id) {
  currentLang = db.getLang() || "kh";
  if (!confirm(t("collectPaymentConfirm"))) return;
  
  const transactions = db.getTransactions();
  const txIdx = transactions.findIndex(t => t.id === id);
  if (txIdx === -1) return;
  
  const tx = transactions[txIdx];
  tx.paymentStatus = "paid";
  tx.cashReceived = tx.total; // fully paid
  tx.changeReturn = 0;
  
  // Settle wholesale outstanding debt if credit-based distributor sale
  if (tx.paymentMethod === "credit" && tx.customerId && tx.customerId.startsWith("d-")) {
    const distId = tx.customerId.substring(2);
    const distributors = db.getDistributors();
    const distIdx = distributors.findIndex(d => d.id === distId);
    if (distIdx !== -1) {
      distributors[distIdx].currentDebt = parseFloat(Math.max(0, distributors[distIdx].currentDebt - tx.total).toFixed(2));
      db.saveDistributors(distributors);
    }
  }
  
  db.saveTransactions(transactions);
  showToast(t("paymentCollected"), "success");
  renderReports();
}

// Refund transaction and add items back to stock
function refundTransaction(id) {
  currentLang = db.getLang() || "kh";
  if (!confirm(t("refundConfirm"))) return;

  const transactions = db.getTransactions();
  const txIdx = transactions.findIndex(t => t.id === id);
  
  if (txIdx === -1 || transactions[txIdx].status === "refunded") return;

  const tx = transactions[txIdx];
  const products = db.getProducts();

  // 1. Add cart items back to products stock
  tx.items.forEach(item => {
    const prodIdx = products.findIndex(p => p.id === item.productId);
    if (prodIdx !== -1) {
      products[prodIdx].stockQty += item.qty;
    }
  });

  // 2. Save products back
  db.saveProducts(products);

  // 3. Adjust distributor debt if paid on credit and still unpaid
  if (tx.paymentMethod === "credit" && tx.paymentStatus === "unpaid" && tx.customerId && tx.customerId.startsWith("d-")) {
    const distId = tx.customerId.substring(2);
    const distributors = db.getDistributors();
    const distIdx = distributors.findIndex(d => d.id === distId);
    if (distIdx !== -1) {
      distributors[distIdx].currentDebt = parseFloat(Math.max(0, distributors[distIdx].currentDebt - tx.total).toFixed(2));
      db.saveDistributors(distributors);
    }
  }

  // 3.1. Cancel associated delivery if present
  const deliveries = db.getDeliveries();
  const delIdx = deliveries.findIndex(d => d.transactionId === tx.id);
  if (delIdx !== -1) {
    deliveries[delIdx].status = "cancelled";
    db.saveDeliveries(deliveries);
  }

  // 4. Mark transaction as refunded
  transactions[txIdx].status = "refunded";
  db.saveTransactions(transactions);

  showToast(t("refunded"), "success");
  renderReports();
}

// Export filtered data to CSV
function exportReportsToCSV() {
  const transactions = db.getTransactions();
  
  const startDateVal = document.getElementById("report-start-date").value;
  const endDateVal = document.getElementById("report-end-date").value;
  const searchQuery = document.getElementById("report-search").value.toLowerCase().trim();

  const startOfDay = startDateVal ? new Date(startDateVal + "T00:00:00") : null;
  const endOfDay = endDateVal ? new Date(endDateVal + "T23:59:59") : null;

  // Filter transactions
  const filtered = transactions.filter(tx => {
    const txDate = new Date(tx.date);
    const matchesStartDate = !startOfDay || txDate >= startOfDay;
    const matchesEndDate = !endOfDay || txDate <= endOfDay;
    
    const custName = getCustomerNameById(tx.customerId, "walk-in").toLowerCase();
    const matchesSearch = tx.id.toLowerCase().includes(searchQuery) || custName.includes(searchQuery);

    return matchesStartDate && matchesEndDate && matchesSearch;
  });

  if (filtered.length === 0) {
    showToast(t("noData"), "warning");
    return;
  }

  // Header columns
  let csvContent = "data:text/csv;charset=utf-8,";
  csvContent += "Transaction ID,Date,Customer Name,Subtotal ($),Discount ($),Tax ($),Total ($),Exchange Rate (KHR),Total (KHR),Payment Status,Status\n";

  // Row columns
  filtered.forEach(tx => {
    const customerName = getCustomerNameById(tx.customerId, "Walk-in").replace(/,/g, "");
    const dateFormatted = new Date(tx.date).toISOString().slice(0, 19).replace("T", " ");
    const totalKHR = Math.round(tx.total * tx.exchangeRate);

    const row = [
      tx.id,
      dateFormatted,
      customerName,
      tx.subtotal.toFixed(2),
      tx.discount.toFixed(2),
      tx.tax.toFixed(2),
      tx.total.toFixed(2),
      tx.exchangeRate,
      totalKHR,
      tx.paymentStatus || "paid",
      tx.status
    ].join(",");

    csvContent += row + "\n";
  });

  // Download logic
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  
  const reportDate = new Date().toISOString().slice(0, 10);
  link.setAttribute("download", `sales_report_${reportDate}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Print detailed A4 sales report
function printSalesReport() {
  const settings = db.getSettings();
  const startDate = document.getElementById("report-start-date").value || "-";
  const endDate = document.getElementById("report-end-date").value || "-";
  
  const totalRevenue = document.getElementById("report-summary-revenue").textContent;
  const totalSales = document.getElementById("report-summary-count").textContent;
  const totalRefunds = document.getElementById("report-summary-refunds").textContent;

  const transactions = db.getTransactions();
  const startDateVal = document.getElementById("report-start-date").value;
  const endDateVal = document.getElementById("report-end-date").value;
  const searchQuery = document.getElementById("report-search").value.toLowerCase().trim();

  // Parse filters
  const startOfDay = startDateVal ? new Date(startDateVal + "T00:00:00") : null;
  const endOfDay = endDateVal ? new Date(endDateVal + "T23:59:59") : null;

  const filtered = transactions.filter(tx => {
    const txDate = new Date(tx.date);
    const matchesStartDate = !startOfDay || txDate >= startOfDay;
    const matchesEndDate = !endOfDay || txDate <= endOfDay;
    const custName = getCustomerNameById(tx.customerId, "walk-in").toLowerCase();
    const matchesSearch = tx.id.toLowerCase().includes(searchQuery) || custName.includes(searchQuery);
    return matchesStartDate && matchesEndDate && matchesSearch;
  });

  const sorted = [...filtered].sort((a, b) => new Date(b.date) - new Date(a.date));

  let tableRows = "";
  sorted.forEach(tx => {
    const customerName = getCustomerNameById(tx.customerId, currentLang === "kh" ? "ភ្ញៀវទូទៅ" : "Walk-in");
    const dateFormatted = new Date(tx.date).toLocaleDateString(currentLang === "kh" ? "km-KH" : "en-US", {
      year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
    });
    const isRefunded = tx.status === "refunded";
    const statusText = isRefunded 
      ? (currentLang === "kh" ? "បានបង្វិលប្រាក់" : "Refunded") 
      : (currentLang === "kh" ? "ជោគជ័យ" : "Success");
    const isUnpaid = tx.paymentStatus === "unpaid";
    const paymentText = isUnpaid 
      ? (currentLang === "kh" ? "មិនទាន់ទូទាត់" : "Unpaid") 
      : (currentLang === "kh" ? "បានទូទាត់" : "Paid");

    tableRows += `
      <tr>
        <td><strong>${tx.id}</strong></td>
        <td>${dateFormatted}</td>
        <td>${customerName}</td>
        <td><strong>$${tx.total.toFixed(2)}</strong></td>
        <td>${formatKHR(tx.total * tx.exchangeRate)} ៛</td>
        <td>${paymentText}</td>
        <td>${statusText}</td>
      </tr>
    `;
  });

  const printWindow = window.open("", "_blank");
  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>${t("salesReportTitle")}</title>
      <style>
        body { font-family: 'Kantumruy Pro', 'Inter', 'Hanuman', sans-serif; background: #fff; color: #000; padding: 24px; }
        .header { text-align: center; margin-bottom: 24px; }
        .header h1 { margin: 0; font-size: 22px; font-weight: bold; }
        .header p { margin: 4px 0; font-size: 13px; color: #555; }
        .header h2 { margin: 16px 0 0 0; font-size: 18px; text-transform: uppercase; border-bottom: 1px solid #000; padding-bottom: 8px; }
        .report-meta { display: flex; justify-content: space-between; margin-bottom: 20px; font-size: 13px; border-bottom: 2px solid #000; padding-bottom: 10px; }
        .kpis { display: flex; justify-content: space-around; background: #f1f5f9; padding: 16px; border-radius: 8px; margin-bottom: 24px; border: 1px solid #cbd5e1; }
        .kpi-card { text-align: center; }
        .kpi-card span { font-size: 11px; text-transform: uppercase; color: #475569; display: block; margin-bottom: 4px; font-weight: 600; }
        .kpi-card h3 { margin: 0; font-size: 20px; font-weight: bold; color: #0f172a; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
        th, td { border: 1px solid #cbd5e1; padding: 10px; text-align: left; }
        th { background: #e2e8f0; font-weight: bold; text-transform: uppercase; }
        tr:nth-child(even) { background: #f8fafc; }
        @media print {
          body { padding: 0; }
          .kpis { background: #f1f5f9 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        ${settings.shopLogo ? `<div style="text-align: center; margin-bottom: 8px;"><img src="${settings.shopLogo}" style="max-height: 50px; max-width: 150px; object-fit: contain;"></div>` : ""}
        <h1>${settings.shopName}</h1>
        <p>${settings.shopAddress} | Phone: ${settings.shopPhone}</p>
        <h2>${t("salesReportTitle")}</h2>
      </div>
      <div class="report-meta">
        <div><strong>${currentLang === "kh" ? "ចាប់ផ្តើម" : "Start Date"}:</strong> ${startDate}</div>
        <div><strong>${currentLang === "kh" ? "បញ្ចប់" : "End Date"}:</strong> ${endDate}</div>
        <div><strong>${currentLang === "kh" ? "ថ្ងៃបោះពុម្ព" : "Printed On"}:</strong> ${new Date().toLocaleString(currentLang === "kh" ? "km-KH" : "en-US")}</div>
      </div>
      <div class="kpis">
        <div class="kpi-card">
          <span>${t("totalRevenue")}</span>
          <h3>${totalRevenue}</h3>
        </div>
        <div class="kpi-card">
          <span>${t("totalSales")}</span>
          <h3>${totalSales}</h3>
        </div>
        <div class="kpi-card">
          <span>${currentLang === "kh" ? "បង្វិលប្រាក់វិញ" : "Refunds"}</span>
          <h3>${totalRefunds}</h3>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>Invoice ID</th>
            <th>កាលបរិច្ឆេទ (Date)</th>
            <th>អតិថិជន (Customer)</th>
            <th>តម្លៃ USD (Total USD)</th>
            <th>តម្លៃ KHR (Total KHR)</th>
            <th>ស្ថានភាពបង់ប្រាក់ (Payment Status)</th>
            <th>ស្ថានភាព (Status)</th>
          </tr>
        </thead>
        <tbody>
          ${tableRows || `<tr><td colspan="7" style="text-align: center;">${t("noData")}</td></tr>`}
        </tbody>
      </table>
    </body>
    </html>
  `);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
    printWindow.close();
  }, 350);
}

// Capture reports dashboard area as PNG image using html2canvas
function downloadReportAsImage() {
  const captureArea = document.getElementById("reports-capture-area");
  if (!captureArea) return;

  showToast(currentLang === "kh" ? "កំពុងបង្កើតរូបភាពរបាយការណ៍..." : "Generating report image...", "info");
  
  html2canvas(captureArea, {
    backgroundColor: "#090d16", // match theme main background
    scale: 2, // high quality
    useCORS: true
  }).then(canvas => {
    const link = document.createElement("a");
    const reportDate = new Date().toISOString().slice(0, 10);
    link.download = `Sales_Report_${reportDate}.png`;
    link.href = canvas.toDataURL("image/png");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(t("reportSavedImage"), "success");
  }).catch(err => {
    console.error("Failed to export report image", err);
    showToast(currentLang === "kh" ? "បរាជ័យក្នុងការទាញយករូបភាព!" : "Failed to generate report image!", "error");
  });
}

// Initial binding
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("report-search")?.addEventListener("input", renderReports);
  document.getElementById("report-start-date")?.addEventListener("change", renderReports);
  document.getElementById("report-end-date")?.addEventListener("change", renderReports);
  document.getElementById("btn-export-csv")?.addEventListener("click", exportReportsToCSV);
  document.getElementById("btn-print-report")?.addEventListener("click", printSalesReport);
  document.getElementById("btn-save-report-img")?.addEventListener("click", downloadReportAsImage);
});
