let updateDeliveryId = null;

function renderDeliveries() {
  const deliveries = db.getDeliveries();
  const tbody = document.getElementById("deliveries-tbody");
  if (!tbody) return;

  tbody.innerHTML = "";

  const searchQuery = document.getElementById("delivery-search").value.toLowerCase().trim();

  const filtered = deliveries.filter(d => {
    return d.recipientName.toLowerCase().includes(searchQuery) ||
           d.phone.includes(searchQuery) ||
           (d.carrier && d.carrier.toLowerCase().includes(searchQuery)) ||
           (d.trackingNo && d.trackingNo.toLowerCase().includes(searchQuery)) ||
           d.transactionId.toLowerCase().includes(searchQuery) ||
           d.id.toLowerCase().includes(searchQuery);
  });

  // Calculate statistics metrics
  updateDeliveryStats(deliveries);

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="10" class="text-center" data-translate="noData">${t("noData")}</td></tr>`;
    return;
  }

  // Sort desc by ID
  const sorted = [...filtered].sort((a, b) => b.id.localeCompare(a.id));

  sorted.forEach(d => {
    const tr = document.createElement("tr");

    // Status formatting
    let statusClass = "badge-secondary";
    let statusText = t("statusPending");
    if (d.status === "in_transit") {
      statusClass = "badge-success";
      statusText = t("statusInTransit");
    } else if (d.status === "delivered") {
      statusClass = "badge-success";
      statusText = t("statusDelivered");
    } else if (d.status === "cancelled") {
      statusClass = "badge-danger";
      statusText = t("statusCancelled");
    }

    const estDateFormatted = d.estDate ? new Date(d.estDate).toLocaleDateString(currentLang === "kh" ? "km-KH" : "en-US", { month: "short", day: "numeric", year: "numeric" }) : "-";

    tr.innerHTML = `
      <td><strong>${d.id}</strong></td>
      <td><strong>${d.transactionId}</strong></td>
      <td>
        <strong>${d.recipientName}</strong><br>
        <small class="text-muted">${d.phone}</small>
      </td>
      <td><span class="delivery-addr-txt" title="${d.address}">${d.address}</span></td>
      <td>${d.carrier || "-"}</td>
      <td><code>${d.trackingNo || "-"}</code></td>
      <td>$${d.deliveryFee.toFixed(2)}</td>
      <td>${estDateFormatted}</td>
      <td><span class="badge ${statusClass}">${statusText}</span></td>
      <td>
        <div class="table-actions">
          <button class="btn btn-icon btn-secondary" onclick="printDeliverySlip('${d.id}')" title="${t("printDeliverySlip")}">
            <i class="fas fa-print"></i>
          </button>
          <button class="btn btn-icon btn-primary" onclick="openUpdateDeliveryModal('${d.id}')" title="${t("updateStatus")}">
            <i class="fas fa-shipping-fast"></i>
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function updateDeliveryStats(deliveries) {
  const pending = deliveries.filter(d => d.status === "pending").length;
  const transit = deliveries.filter(d => d.status === "in_transit").length;
  const delivered = deliveries.filter(d => d.status === "delivered").length;

  const pendEl = document.getElementById("del-stat-pending");
  const tranEl = document.getElementById("del-stat-transit");
  const delEl = document.getElementById("del-stat-delivered");

  if (pendEl) pendEl.textContent = pending;
  if (tranEl) tranEl.textContent = transit;
  if (delEl) delEl.textContent = delivered;
}

function openUpdateDeliveryModal(id) {
  const deliveries = db.getDeliveries();
  const d = deliveries.find(x => x.id === id);
  if (!d) return;

  updateDeliveryId = id;
  document.getElementById("update-del-status").value = d.status;
  document.getElementById("update-del-carrier").value = d.carrier || "";
  document.getElementById("update-del-tracking").value = d.trackingNo || "";
  document.getElementById("update-del-estdate").value = d.estDate || "";

  openModal("modal-update-delivery");
}

function saveDeliveryStatus(event) {
  event.preventDefault();

  const status = document.getElementById("update-del-status").value;
  const carrier = document.getElementById("update-del-carrier").value.trim();
  const trackingNo = document.getElementById("update-del-tracking").value.trim();
  const estDate = document.getElementById("update-del-estdate").value;

  const deliveries = db.getDeliveries();
  const idx = deliveries.findIndex(x => x.id === updateDeliveryId);

  if (idx !== -1) {
    deliveries[idx] = {
      ...deliveries[idx],
      status,
      carrier,
      trackingNo,
      estDate
    };
    db.saveDeliveries(deliveries);
    showToast(t("deliveryUpdated"), "success");
  }

  closeModal("modal-update-delivery");
  renderDeliveries();
}

// Print thermal delivery waybill slip
function printDeliverySlip(deliveryId) {
  const deliveries = db.getDeliveries();
  const d = deliveries.find(x => x.id === deliveryId);
  if (!d) return;

  const transactions = db.getTransactions();
  const tx = transactions.find(t => t.id === d.transactionId);
  const settings = db.getSettings();

  // Load items from related transaction
  let itemsHTML = "";
  if (tx && tx.items) {
    tx.items.forEach(item => {
      itemsHTML += `
        <tr>
          <td>${item.productName}</td>
          <td style="text-align: center; width: 60px;">x${item.qty}</td>
        </tr>
      `;
    });
  } else {
    itemsHTML = `<tr><td colspan="2" style="text-align: center; color: var(--text-muted);">- No Items -</td></tr>`;
  }

  // Payment Status block (COD vs PAID)
  let paymentBlock = "";
  const isUnpaid = tx ? tx.paymentStatus === "unpaid" : true;

  if (isUnpaid && tx) {
    const codUsd = tx.total;
    const codKhr = Math.round(codUsd * tx.exchangeRate);
    paymentBlock = `
      <div class="cod-box">
        <span class="cod-label">${t("codAmount")}</span>
        <div class="cod-val">$${codUsd.toFixed(2)}</div>
        <div class="cod-val-khr">${formatKHR(codKhr)} ៛</div>
      </div>
    `;
  } else {
    paymentBlock = `
      <div class="paid-box">
        PAID / បានទូទាត់រួច
      </div>
    `;
  }

  const printWindow = window.open("", "_blank");
  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>${t("deliverySlipTitle")}</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Hanuman:wght@400;700&family=Inter:wght@400;600;700&display=swap');
        body {
          font-family: 'Inter', 'Hanuman', sans-serif;
          color: #000;
          background: #fff;
          padding: 12px;
          max-width: 300px;
          margin: 0 auto;
          font-size: 13px;
          line-height: 1.4;
        }
        .header {
          text-align: center;
          margin-bottom: 12px;
          border-bottom: 2px dashed #000;
          padding-bottom: 10px;
        }
        .header h2 {
          margin: 0;
          font-size: 16px;
          font-weight: 700;
        }
        .header p {
          margin: 3px 0;
          font-size: 11px;
          color: #555;
        }
        .header .slip-title {
          font-size: 12px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          margin-top: 8px;
          display: inline-block;
          border: 1px solid #000;
          padding: 2px 8px;
        }
        .meta-grid {
          display: grid;
          grid-template-columns: auto 1fr;
          gap: 4px 10px;
          margin-bottom: 12px;
          font-size: 11px;
        }
        .meta-grid strong {
          color: #555;
        }
        .recipient-block {
          background: #f8fafc;
          border: 1px solid #cbd5e1;
          padding: 8px 10px;
          border-radius: 6px;
          margin-bottom: 12px;
        }
        .recipient-title {
          font-size: 9px;
          text-transform: uppercase;
          color: #475569;
          font-weight: 600;
          margin-bottom: 4px;
          display: block;
        }
        .recipient-name {
          font-size: 14px;
          font-weight: 700;
          margin-bottom: 2px;
        }
        .recipient-phone {
          font-size: 12px;
          font-weight: 600;
          margin-bottom: 4px;
        }
        .recipient-address {
          font-size: 12px;
          white-space: pre-wrap;
          word-break: break-word;
        }
        .items-title {
          font-size: 11px;
          font-weight: bold;
          text-transform: uppercase;
          margin-bottom: 6px;
          border-bottom: 1px solid #000;
          padding-bottom: 2px;
        }
        .items-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 14px;
          font-size: 12px;
        }
        .items-table td {
          padding: 6px 0;
          border-bottom: 1px dashed #e2e8f0;
        }
        .cod-box {
          text-align: center;
          border: 2px solid #000;
          padding: 10px;
          border-radius: 6px;
          margin-top: 14px;
        }
        .cod-label {
          font-size: 10px;
          font-weight: bold;
          text-transform: uppercase;
          display: block;
          color: #000;
          margin-bottom: 4px;
          letter-spacing: 0.5px;
        }
        .cod-val {
          font-size: 24px;
          font-weight: 800;
          line-height: 1.1;
        }
        .cod-val-khr {
          font-size: 14px;
          font-weight: 600;
          margin-top: 2px;
        }
        .paid-box {
          text-align: center;
          background: #f1f5f9;
          border: 2px dashed #000;
          font-size: 14px;
          font-weight: 800;
          padding: 10px;
          border-radius: 6px;
          margin-top: 14px;
        }
        .footer {
          text-align: center;
          font-size: 10px;
          color: #64748b;
          margin-top: 16px;
          border-top: 1px dashed #cbd5e1;
          padding-top: 8px;
        }
        @media print {
          body {
            padding: 0;
            margin: 0;
          }
          .recipient-block {
            background: none !important;
            border-color: #000 !important;
          }
        }
      </style>
    </head>
    <body>
      <div class="header">
        ${settings.shopLogo ? `<div style="text-align: center; margin-bottom: 8px;"><img src="${settings.shopLogo}" style="max-height: 50px; max-width: 120px; object-fit: contain;"></div>` : ""}
        <h2>${settings.shopName}</h2>
        <p>${settings.shopAddress}</p>
        <p>Phone: ${settings.shopPhone}</p>
        <span class="slip-title">${t("deliverySlipTitle")}</span>
      </div>
      
      <div class="meta-grid">
        <strong>Waybill ID:</strong> <span>${d.id}</span>
        <strong>Order ID:</strong> <span>${d.transactionId}</span>
        <strong>Carrier:</strong> <span>${d.carrier || "-"}</span>
        <strong>Est. Date:</strong> <span>${d.estDate ? new Date(d.estDate).toLocaleDateString() : "-"}</span>
      </div>
      
      <div class="recipient-block">
        <span class="recipient-title">${t("receiver")} / Ship To</span>
        <div class="recipient-name">${d.recipientName}</div>
        <div class="recipient-phone">📞 ${d.phone}</div>
        <div class="recipient-address">📍 ${d.address}</div>
      </div>
      
      <div class="items-title">Items in Package</div>
      <table class="items-table">
        <tbody>
          ${itemsHTML}
        </tbody>
      </table>
      
      ${paymentBlock}
      
      <div class="footer">
        Thank you for shopping with us!
      </div>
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

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("delivery-search")?.addEventListener("input", renderDeliveries);
  document.getElementById("update-delivery-form")?.addEventListener("submit", saveDeliveryStatus);
});
