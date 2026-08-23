let currentLang = db.getLang();

// Active View State
let currentView = "dashboard";

// Toast Alert System
function showToast(message, type = "success") {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast ${type} animate-fade-in`;
  
  let icon = "fa-check-circle";
  if (type === "warning") icon = "fa-exclamation-triangle";
  if (type === "danger" || type === "error") icon = "fa-times-circle";
  if (type === "info") icon = "fa-info-circle";

  toast.innerHTML = `
    <i class="fas ${icon}"></i>
    <div class="toast-content">${message}</div>
  `;

  container.appendChild(toast);

  // Slide out after 3 seconds
  setTimeout(() => {
    toast.classList.replace("animate-fade-in", "animate-fade-out");
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 3000);
}

// Modal management helpers
function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add("active");
    document.body.style.overflow = "hidden"; // Prevent body scrolling
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove("active");
    document.body.style.overflow = ""; // Restore body scrolling
  }
}

// Multi-language Translation Engine
function t(key, replacements = {}) {
  let text = translations[currentLang]?.[key] || key;
  for (const [k, v] of Object.entries(replacements)) {
    text = text.replace(`{${k}}`, v);
  }
  return text;
}

function updateAppLogo() {
  const settings = db.getSettings();
  const logoImg = document.getElementById("app-logo-img");
  const logoIcon = document.getElementById("app-logo-icon");
  if (settings && settings.shopLogo) {
    if (logoImg) {
      logoImg.src = settings.shopLogo;
      logoImg.style.display = "block";
    }
    if (logoIcon) {
      logoIcon.style.display = "none";
    }
  } else {
    if (logoImg) {
      logoImg.src = "";
      logoImg.style.display = "none";
    }
    if (logoIcon) {
      logoIcon.style.display = "block";
    }
  }
}

function applyTranslations() {
  // Translate texts
  document.querySelectorAll("[data-translate]").forEach(el => {
    const key = el.getAttribute("data-translate");
    el.textContent = t(key);
  });

  // Translate placeholders
  document.querySelectorAll("[data-translate-placeholder]").forEach(el => {
    const key = el.getAttribute("data-translate-placeholder");
    el.placeholder = t(key);
  });

  // Update language buttons active state in sidebar
  const khBtn = document.getElementById("lang-kh-btn");
  const enBtn = document.getElementById("lang-en-btn");
  if (khBtn && enBtn) {
    if (currentLang === "kh") {
      khBtn.classList.add("active");
      enBtn.classList.remove("active");
    } else {
      enBtn.classList.add("active");
      khBtn.classList.remove("active");
    }
  }

  // Update UI components that are open
  refreshCurrentView();
}

function changeLanguage(lang) {
  if (lang !== "kh" && lang !== "en") return;
  currentLang = lang;
  db.saveLang(lang);
  applyTranslations();
  showToast(lang === "kh" ? "បានប្តូរទៅជាភាសាខ្មែរ" : "Switched to English", "info");
}

// Navigation Views Switcher
function switchView(viewId) {
  // Hide all views
  document.querySelectorAll(".view-panel").forEach(panel => {
    panel.classList.remove("active");
  });

  // Show target view
  const targetPanel = document.getElementById(`view-${viewId}`);
  if (targetPanel) {
    targetPanel.classList.add("active");
  }

  // Update sidebar links active state
  document.querySelectorAll(".sidebar-nav a").forEach(link => {
    link.classList.remove("active");
    if (link.getAttribute("data-view") === viewId) {
      link.classList.add("active");
    }
  });

  currentView = viewId;
  refreshCurrentView();
  
  // Close mobile sidebar if open (to be responsive)
  const sidebar = document.querySelector(".sidebar");
  if (sidebar && sidebar.classList.contains("mobile-open")) {
    sidebar.classList.remove("mobile-open");
  }
}

// Refresh whatever view is currently active
function refreshCurrentView() {
  switch (currentView) {
    case "dashboard":
      if (typeof updateDashboard === "function") updateDashboard();
      break;
    case "pos":
      if (typeof renderPOS === "function") renderPOS();
      break;
    case "products":
      if (typeof renderProducts === "function") renderProducts();
      break;
    case "customers":
      if (typeof renderCustomers === "function") renderCustomers();
      break;
    case "distributors":
      if (typeof renderDistributors === "function") renderDistributors();
      break;
    case "deliveries":
      if (typeof renderDeliveries === "function") renderDeliveries();
      break;
    case "reports":
      if (typeof renderReports === "function") renderReports();
      break;
    case "settings":
      if (typeof renderSettings === "function") renderSettings();
      break;
  }
}

// Initial Setup
document.addEventListener("DOMContentLoaded", () => {
  // Apply translations initially
  applyTranslations();

  // Apply logo initially
  updateAppLogo();

  // Navigation click listeners
  document.querySelectorAll(".sidebar-nav a[data-view]").forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const viewId = link.getAttribute("data-view");
      switchView(viewId);
    });
  });

  // Language selectors click listeners
  document.getElementById("lang-kh-btn")?.addEventListener("click", () => changeLanguage("kh"));
  document.getElementById("lang-en-btn")?.addEventListener("click", () => changeLanguage("en"));

  // Mobile sidebar toggle click listener
  document.getElementById("mobile-menu-toggle")?.addEventListener("click", () => {
    const sidebar = document.querySelector(".sidebar");
    if (sidebar) {
      sidebar.classList.toggle("mobile-open");
    }
  });

  // Modal click outside to close listener
  window.addEventListener("click", (e) => {
    if (e.target.classList.contains("modal")) {
      closeModal(e.target.id);
    }
  });

  // Modal close buttons
  document.querySelectorAll(".modal-close-btn, .btn-close-modal").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const modal = e.target.closest(".modal");
      if (modal) closeModal(modal.id);
    });
  });
});
