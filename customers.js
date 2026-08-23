let customersEditingId = null;

function renderCustomers() {
  const customers = db.getCustomers();
  const transactions = db.getTransactions();
  const tbody = document.getElementById("customers-tbody");
  if (!tbody) return;

  tbody.innerHTML = "";

  const searchQuery = document.getElementById("customer-search").value.toLowerCase().trim();
  const statusFilter = document.getElementById("customer-filter-status")?.value || "";

  const now = new Date();

  // Process customers with their calculated status
  const processedCustomers = customers.map(c => {
    // Find all transactions for this customer
    const cTx = transactions.filter(tx => 
      tx.customerId === c.id || 
      tx.customerId === "c-" + c.id
    );

    let lastActiveDays = null;
    let statusKey = "never"; // default
    let lastTxDate = null;

    if (cTx.length > 0) {
      // Find the latest transaction date
      const dates = cTx.map(tx => new Date(tx.date));
      lastTxDate = new Date(Math.max.apply(null, dates));
      
      const diffTime = Math.abs(now - lastTxDate);
      lastActiveDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

      if (lastActiveDays <= 7) {
        statusKey = "active";
      } else if (lastActiveDays <= 15) {
        statusKey = "inactive7";
      } else if (lastActiveDays <= 30) {
        statusKey = "inactive15";
      } else {
        statusKey = "inactive30";
      }
    }

    // Calculate completed total purchases
    const totalPurchased = cTx
      .filter(tx => tx.status === "completed")
      .reduce((sum, tx) => sum + tx.total, 0);

    return {
      ...c,
      statusKey,
      lastActiveDays,
      lastTxDate,
      totalPurchased
    };
  });

  // Apply filters
  const filtered = processedCustomers.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchQuery) || c.phone.includes(searchQuery);
    const matchesStatus = statusFilter === "" || c.statusKey === statusFilter;
    return matchesSearch && matchesStatus;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center" data-translate="noData">${t("noData")}</td></tr>`;
    return;
  }

  filtered.forEach(c => {
    // Determine activity badge style and text
    let statusClass = "badge-secondary";
    let statusText = t("statusNever");

    if (c.statusKey === "active") {
      statusClass = "badge-success";
      statusText = t("statusActive");
    } else if (c.statusKey === "inactive7") {
      statusClass = "badge-warning";
      statusText = t("statusInactive7");
    } else if (c.statusKey === "inactive15") {
      // Custom styled orange badge for Inactive > 15 days
      statusClass = "badge-warning";
      statusText = t("statusInactive15");
    } else if (c.statusKey === "inactive30") {
      statusClass = "badge-danger";
      statusText = t("statusInactive30");
    }

    const lastActiveLabel = c.lastActiveDays !== null 
      ? (currentLang === "kh" ? `${c.lastActiveDays} ថ្ងៃមុន` : `${c.lastActiveDays} days ago`)
      : "-";

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${c.id}</strong></td>
      <td><strong>${c.name}</strong></td>
      <td>${c.phone}</td>
      <td><span class="delivery-addr-txt" title="${c.deliveryLocation || "-"}">${c.deliveryLocation || "-"}</span></td>
      <td><span class="delivery-addr-txt" title="${c.address || "-"}">${c.address || "-"}</span></td>
      <td><span class="badge ${statusClass}">${statusText} <small style="display:block; opacity:0.8; font-size:9px;">${lastActiveLabel}</small></span></td>
      <td><span class="text-success font-semibold">$${c.totalPurchased.toFixed(2)}</span></td>
      <td>
        <div class="table-actions">
          <button class="btn btn-icon btn-info" onclick="openCustomerProfileModal('${c.id}')" title="${t("viewHistory")}">
            <i class="fas fa-eye"></i>
          </button>
          <button class="btn btn-icon btn-primary" onclick="openEditCustomerModal('${c.id}')" title="${t("editCustomerDetails")}">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn btn-icon btn-danger" onclick="deleteCustomer('${c.id}')" title="${t("deleteConfirmCustomer")}">
            <i class="fas fa-trash-alt"></i>
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function openAddCustomerModal() {
  customersEditingId = null;
  document.getElementById("customer-modal-title").textContent = t("addNewCustomer");

  document.getElementById("cust-name").value = "";
  document.getElementById("cust-phone").value = "";
  document.getElementById("cust-delivery-location").value = "";
  document.getElementById("cust-address").value = "";

  openModal("modal-customer");
}

function openEditCustomerModal(id) {
  const customers = db.getCustomers();
  const cust = customers.find(c => c.id === id);
  if (!cust) return;

  customersEditingId = id;
  document.getElementById("customer-modal-title").textContent = t("editCustomerDetails");

  document.getElementById("cust-name").value = cust.name;
  document.getElementById("cust-phone").value = cust.phone;
  document.getElementById("cust-delivery-location").value = cust.deliveryLocation || "";
  document.getElementById("cust-address").value = cust.address || "";

  openModal("modal-customer");
}

function saveCustomer(event) {
  event.preventDefault();

  const name = document.getElementById("cust-name").value.trim();
  const phone = document.getElementById("cust-phone").value.trim();
  const deliveryLocation = document.getElementById("cust-delivery-location").value.trim();
  const address = document.getElementById("cust-address").value.trim();

  if (!name || !phone) {
    showToast(t("fillRequired"), "error");
    return;
  }

  const customers = db.getCustomers();

  if (customersEditingId === null) {
    // Add Mode
    const newCust = {
      id: "C" + (customers.length + 100 + 1),
      name,
      phone,
      deliveryLocation,
      address
    };
    customers.push(newCust);
    db.saveCustomers(customers);
    showToast(t("customerAdded"), "success");
  } else {
    // Edit Mode
    const idx = customers.findIndex(c => c.id === customersEditingId);
    if (idx !== -1) {
      customers[idx] = {
        ...customers[idx],
        name,
        phone,
        deliveryLocation,
        address
      };
      db.saveCustomers(customers);
      showToast(t("customerUpdated"), "success");
    }
  }

  closeModal("modal-customer");
  renderCustomers();
}

function deleteCustomer(id) {
  if (!confirm(t("deleteConfirmCustomer"))) return;

  let customers = db.getCustomers();
  customers = customers.filter(c => c.id !== id);
  db.saveCustomers(customers);

  showToast(t("customerDeleted"), "success");
  renderCustomers();
}

// Purchase History Visualizer
function openCustomerProfileModal(id) {
  const customers = db.getCustomers();
  const c = customers.find(x => x.id === id);
  if (!c) return;

  // Set Profile Metadata
  document.getElementById("prof-name").textContent = c.name;
  document.getElementById("prof-phone").textContent = c.phone;
  document.getElementById("prof-location").textContent = c.deliveryLocation || "-";
  document.getElementById("prof-address").textContent = c.address || "-";

  const transactions = db.getTransactions();
  const cTx = transactions.filter(tx => tx.customerId === c.id || tx.customerId === "c-" + c.id);

  // Sum Stats
  const completedTx = cTx.filter(t => t.status === "completed");
  const totalSpent = completedTx.reduce((sum, t) => sum + t.total, 0);
  document.getElementById("prof-total-spent").textContent = `$${totalSpent.toFixed(2)}`;
  document.getElementById("prof-tx-count").textContent = completedTx.length;

  const historyTbody = document.getElementById("prof-history-tbody");
  if (historyTbody) {
    historyTbody.innerHTML = "";
    
    if (cTx.length === 0) {
      historyTbody.innerHTML = `<tr><td colspan="6" class="text-center">${t("neverPurchased")}</td></tr>`;
    } else {
      // Sort transactions descending by date
      const sortedTx = [...cTx].sort((a, b) => new Date(b.date) - new Date(a.date));

      sortedTx.forEach(tx => {
        const tr = document.createElement("tr");

        // Format products list
        const itemsList = tx.items.map(item => `${item.name} (x${item.qty})`).join(", ");
        
        const dateFormatted = new Date(tx.date).toLocaleDateString(currentLang === "kh" ? "km-KH" : "en-US", {
          month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit"
        });

        const isRefunded = tx.status === "refunded";
        const statusBadge = isRefunded ? "badge-danger" : "badge-success";
        const statusText = isRefunded 
          ? (currentLang === "kh" ? "បង្វិលប្រាក់" : "Refunded") 
          : (currentLang === "kh" ? "ជោគជ័យ" : "Success");

        // Find associated delivery if exists
        const deliveries = db.getDeliveries();
        const del = deliveries.find(d => d.transactionId === tx.id);

        tr.innerHTML = `
          <td><strong>${tx.id}</strong></td>
          <td>${dateFormatted}</td>
          <td><span class="delivery-addr-txt" title="${itemsList}">${itemsList}</span></td>
          <td><strong>$${tx.total.toFixed(2)}</strong></td>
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
            </div>
          </td>
        `;
        historyTbody.appendChild(tr);
      });
    }
  }

  openModal("modal-customer-profile");
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("customer-search")?.addEventListener("input", renderCustomers);
  document.getElementById("customer-filter-status")?.addEventListener("change", renderCustomers);
  document.getElementById("customer-form")?.addEventListener("submit", saveCustomer);
});
