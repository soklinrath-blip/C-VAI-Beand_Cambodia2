function renderSettings() {
  const settings = db.getSettings();

  const logoPreview = document.getElementById("set-shop-logo-preview");
  if (logoPreview) {
    logoPreview.src = settings.shopLogo || "";
    logoPreview.style.display = settings.shopLogo ? "block" : "none";
  }

  document.getElementById("set-shop-name").value = settings.shopName || "";
  document.getElementById("set-shop-phone").value = settings.shopPhone || "";
  document.getElementById("set-shop-address").value = settings.shopAddress || "";
  document.getElementById("set-receipt-footer").value = settings.receiptFooter || "";
  document.getElementById("set-exchange-rate").value = settings.exchangeRate || 4100;
  
  // KHQR loading fields
  const khqrEnabled = settings.khqrEnabled || false;
  document.getElementById("set-khqr-enabled").checked = khqrEnabled;
  document.getElementById("set-khqr-name").value = settings.khqrAccountName || "";
  document.getElementById("set-khqr-number").value = settings.khqrAccountNumber || "";
  
  const preview = document.getElementById("set-khqr-preview");
  if (preview) {
    preview.src = settings.khqrImage || "";
    preview.style.display = settings.khqrImage ? "block" : "none";
  }
}

function saveSettingsForm(event) {
  event.preventDefault();

  const shopName = document.getElementById("set-shop-name").value.trim();
  const shopPhone = document.getElementById("set-shop-phone").value.trim();
  const shopAddress = document.getElementById("set-shop-address").value.trim();
  const receiptFooter = document.getElementById("set-receipt-footer").value.trim();
  const exchangeRate = parseInt(document.getElementById("set-exchange-rate").value);
  const shopLogo = document.getElementById("set-shop-logo-preview")?.src || "";

  const khqrEnabled = document.getElementById("set-khqr-enabled").checked;
  const khqrAccountName = document.getElementById("set-khqr-name").value.trim();
  const khqrAccountNumber = document.getElementById("set-khqr-number").value.trim();
  const khqrImage = document.getElementById("set-khqr-preview")?.src || "";

  if (!shopName || !shopPhone || !shopAddress || isNaN(exchangeRate) || exchangeRate <= 0) {
    showToast(t("fillRequired"), "error");
    return;
  }

  const settings = {
    shopName,
    shopPhone,
    shopAddress,
    receiptFooter,
    exchangeRate,
    khqrEnabled,
    khqrAccountName,
    khqrAccountNumber,
    khqrImage,
    shopLogo
  };

  db.saveSettings(settings);
  showToast(t("settingsSaved"), "success");
  
  renderSettings();
  if (typeof updateAppLogo === "function") updateAppLogo();
}

// Backup localstorage database to a downloadable JSON file
function backupDatabase() {
  const backupData = {
    products: db.getProducts(),
    customers: db.getCustomers(),
    transactions: db.getTransactions(),
    settings: db.getSettings(),
    lang: db.getLang()
  };

  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2));
  const link = document.createElement("a");
  
  const backupDate = new Date().toISOString().slice(0, 10);
  link.setAttribute("href", dataStr);
  link.setAttribute("download", `sales_mgr_backup_${backupDate}.json`);
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  showToast(currentLang === "kh" ? "បានទាញយកឯកសារបម្រុងទុក!" : "Database backup file downloaded!", "success");
}

// Trigger hidden file picker to load JSON and restore database
function triggerRestoreDatabase() {
  document.getElementById("db-restore-file").click();
}

function restoreDatabase(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = JSON.parse(e.target.result);
      
      // Simple validation to ensure file is our backup format
      if (data.products && data.customers && data.transactions && data.settings) {
        db.saveProducts(data.products);
        db.saveCustomers(data.customers);
        db.saveTransactions(data.transactions);
        db.saveSettings(data.settings);
        if (data.lang) db.saveLang(data.lang);

        showToast(t("importSuccess"), "success");
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      } else {
        showToast(t("importFailed"), "error");
      }
    } catch (err) {
      console.error(err);
      showToast(t("importFailed"), "error");
    }
  };
  reader.readAsText(file);
}

// Reset Database Confirmation
function confirmClearDatabase() {
  if (confirm(t("clearDataConfirm"))) {
    db.reset();
    showToast(t("dataCleared"), "success");
  }
}

// Load Demo Data Confirmation
function loadDemoDatabase() {
  db.loadDemo();
  showToast(t("demoDataLoaded"), "success");
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("settings-form")?.addEventListener("submit", saveSettingsForm);
  document.getElementById("btn-backup-db")?.addEventListener("click", backupDatabase);
  document.getElementById("btn-restore-db")?.addEventListener("click", triggerRestoreDatabase);
  document.getElementById("db-restore-file")?.addEventListener("change", restoreDatabase);
  document.getElementById("btn-demo-db")?.addEventListener("click", loadDemoDatabase);
  document.getElementById("btn-reset-db")?.addEventListener("click", confirmClearDatabase);
  
  // Shop logo file picker upload listener
  document.getElementById("set-shop-logo-file")?.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const preview = document.getElementById("set-shop-logo-preview");
        if (preview) {
          preview.src = event.target.result;
          preview.style.display = "block";
        }
      };
      reader.readAsDataURL(file);
    }
  });

  // File upload to base64 converter listener
  document.getElementById("set-khqr-file")?.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const preview = document.getElementById("set-khqr-preview");
        if (preview) {
          preview.src = event.target.result;
          preview.style.display = "block";
        }
      };
      reader.readAsDataURL(file);
    }
  });
});
