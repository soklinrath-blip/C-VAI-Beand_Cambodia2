let distributorsEditingId = null;
let repayDebtDistributorId = null;

function renderDistributors() {
  const distributors = db.getDistributors();
  const tbody = document.getElementById("distributors-tbody");
  if (!tbody) return;

  tbody.innerHTML = "";

  const searchQuery = document.getElementById("distributor-search").value.toLowerCase().trim();

  const filtered = distributors.filter(d => {
    return d.name.toLowerCase().includes(searchQuery) || 
           d.contact.toLowerCase().includes(searchQuery) || 
           d.phone.includes(searchQuery);
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center" data-translate="noData">${t("noData")}</td></tr>`;
    return;
  }

  filtered.forEach(d => {
    const tr = document.createElement("tr");
    
    // Highlight if close to credit limit or has high debt
    const isDebtHigh = d.currentDebt >= d.creditLimit * 0.9;
    const debtClass = isDebtHigh ? "text-danger font-bold" : "text-warning font-semibold";
    const availableCredit = d.creditLimit - d.currentDebt;

    tr.innerHTML = `
      <td><strong>${d.id}</strong></td>
      <td><strong>${d.name}</strong></td>
      <td>${d.contact}</td>
      <td>${d.phone}</td>
      <td>${d.address || "-"}</td>
      <td>$${d.creditLimit.toFixed(2)}</td>
      <td class="${debtClass}">$${d.currentDebt.toFixed(2)}</td>
      <td>
        <div class="table-actions">
          ${d.currentDebt > 0 ? `
            <button class="btn btn-icon btn-success" onclick="openRepayDebtModal('${d.id}')" title="${t("receivePayment")}">
              <i class="fas fa-hand-holding-usd"></i>
            </button>
          ` : ""}
          <button class="btn btn-icon btn-primary" onclick="openEditDistributorModal('${d.id}')" title="${t("editDistributorDetails")}">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn btn-icon btn-danger" onclick="deleteDistributor('${d.id}')" title="${t("deleteConfirmDistributor")}">
            <i class="fas fa-trash-alt"></i>
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function openAddDistributorModal() {
  distributorsEditingId = null;
  document.getElementById("distributor-modal-title").textContent = t("addNewDistributor");

  document.getElementById("dist-name").value = "";
  document.getElementById("dist-contact").value = "";
  document.getElementById("dist-phone").value = "";
  document.getElementById("dist-address").value = "";
  document.getElementById("dist-credit").value = "1000";

  openModal("modal-distributor");
}

function openEditDistributorModal(id) {
  const distributors = db.getDistributors();
  const dist = distributors.find(d => d.id === id);
  if (!dist) return;

  distributorsEditingId = id;
  document.getElementById("distributor-modal-title").textContent = t("editDistributorDetails");

  document.getElementById("dist-name").value = dist.name;
  document.getElementById("dist-contact").value = dist.contact;
  document.getElementById("dist-phone").value = dist.phone;
  document.getElementById("dist-address").value = dist.address || "";
  document.getElementById("dist-credit").value = dist.creditLimit;

  openModal("modal-distributor");
}

function saveDistributor(event) {
  event.preventDefault();

  const name = document.getElementById("dist-name").value.trim();
  const contact = document.getElementById("dist-contact").value.trim();
  const phone = document.getElementById("dist-phone").value.trim();
  const address = document.getElementById("dist-address").value.trim();
  const creditLimit = parseFloat(document.getElementById("dist-credit").value);

  if (!name || !contact || !phone || isNaN(creditLimit) || creditLimit < 0) {
    showToast(t("fillRequired"), "error");
    return;
  }

  const distributors = db.getDistributors();

  if (distributorsEditingId === null) {
    // Add Mode
    const newDist = {
      id: "D" + (distributors.length + 100 + 1),
      name,
      contact,
      phone,
      address,
      creditLimit,
      currentDebt: 0.00
    };
    distributors.push(newDist);
    db.saveDistributors(distributors);
    showToast(t("distributorAdded"), "success");
  } else {
    // Edit Mode
    const idx = distributors.findIndex(d => d.id === distributorsEditingId);
    if (idx !== -1) {
      distributors[idx] = {
        ...distributors[idx],
        name,
        contact,
        phone,
        address,
        creditLimit
      };
      db.saveDistributors(distributors);
      showToast(t("distributorUpdated"), "success");
    }
  }

  closeModal("modal-distributor");
  renderDistributors();
}

function deleteDistributor(id) {
  if (!confirm(t("deleteConfirmDistributor"))) return;

  let distributors = db.getDistributors();
  
  // Prevent delete if they have outstanding debt
  const dist = distributors.find(d => d.id === id);
  if (dist && dist.currentDebt > 0) {
    showToast(currentLang === "kh" ? "មិនអាចលុបដេប៉ូនេះបានទេ! ព្រោះពួកគេនៅមានបំណុលមិនទាន់ទូទាត់។" : "Cannot delete distributor! They still have outstanding debt.", "error");
    return;
  }

  distributors = distributors.filter(d => d.id !== id);
  db.saveDistributors(distributors);

  showToast(t("distributorDeleted"), "success");
  renderDistributors();
}

// Repay Debt operations
function openRepayDebtModal(id) {
  const distributors = db.getDistributors();
  const dist = distributors.find(d => d.id === id);
  if (!dist) return;

  repayDebtDistributorId = id;
  document.getElementById("repay-dist-name").textContent = dist.name;
  document.getElementById("repay-current-debt").textContent = `$${dist.currentDebt.toFixed(2)}`;
  document.getElementById("repay-amount").value = "";
  document.getElementById("repay-amount").max = dist.currentDebt;

  openModal("modal-repay-debt");
}

function saveDebtRepayment(event) {
  event.preventDefault();

  const repayAmount = parseFloat(document.getElementById("repay-amount").value);
  if (isNaN(repayAmount) || repayAmount <= 0) {
    showToast(t("invalidInput"), "error");
    return;
  }

  const distributors = db.getDistributors();
  const idx = distributors.findIndex(d => d.id === repayDebtDistributorId);

  if (idx !== -1) {
    const dist = distributors[idx];
    if (repayAmount > dist.currentDebt) {
      showToast(currentLang === "kh" ? "ចំនួនប្រាក់សងមិនអាចលើសពីចំនួនបំណុលឡើយ!" : "Payment amount cannot exceed outstanding debt!", "error");
      return;
    }

    distributors[idx].currentDebt = parseFloat((dist.currentDebt - repayAmount).toFixed(2));
    db.saveDistributors(distributors);
    showToast(t("debtRepaymentSuccess"), "success");
  }

  closeModal("modal-repay-debt");
  renderDistributors();
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("distributor-search")?.addEventListener("input", renderDistributors);
  document.getElementById("distributor-form")?.addEventListener("submit", saveDistributor);
  document.getElementById("repay-debt-form")?.addEventListener("submit", saveDebtRepayment);
});
