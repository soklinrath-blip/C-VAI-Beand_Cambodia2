let productsEditingId = null;
let stockAdjustProductId = null;
let selectedProductImageBase64 = null;

function renderProducts() {
  const products = db.getProducts();
  const tbody = document.getElementById("products-tbody");
  if (!tbody) return;

  tbody.innerHTML = "";

  const searchQuery = document.getElementById("product-search").value.toLowerCase();
  const filterCat = document.getElementById("product-filter-category").value;

  // Filter products
  const filtered = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery) || p.code.toLowerCase().includes(searchQuery);
    const matchesCategory = filterCat === "" || p.category === filterCat;
    return matchesSearch && matchesCategory;
  });

  // Populate category filter dropdown if empty (other than 'All')
  populateProductCategoryDropdown(products);

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="text-center" data-translate="noData">${t("noData")}</td></tr>`;
    return;
  }

  filtered.forEach(p => {
    const tr = document.createElement("tr");
    
    // Low stock warning class
    const isLowStock = p.stockQty <= p.alertQty;
    const stockClass = isLowStock ? "text-danger font-bold" : "text-success";
    const badgeHtml = isLowStock 
      ? `<span class="badge badge-danger">${t("lowStockShort")}</span>` 
      : "";

    const imgHtml = p.image 
      ? `<img class="prod-thumbnail" src="${p.image}" alt="${p.name}">`
      : `<div class="prod-thumbnail"><i class="fas fa-box" style="opacity: 0.3; font-size: 14px;"></i></div>`;

    tr.innerHTML = `
      <td><strong>${p.code}</strong></td>
      <td>
        <div class="prod-thumbnail-container">
          ${imgHtml}
          <div>
            <span class="product-name-txt">${p.name}</span>
            ${badgeHtml ? '<br>' + badgeHtml : ''}
          </div>
        </div>
      </td>
      <td><span class="badge badge-secondary">${p.category}</span></td>
      <td>$${p.costPrice.toFixed(2)}</td>
      <td><strong>$${p.sellingPrice.toFixed(2)}</strong></td>
      <td>$${(p.wholesalePrice || 0).toFixed(2)}</td>
      <td class="${stockClass}">${p.stockQty}</td>
      <td>${p.alertQty}</td>
      <td>
        <div class="table-actions">
          <button class="btn btn-icon btn-secondary" onclick="openStockAdjustModal('${p.id}')" title="${t("quickStock")}">
            <i class="fas fa-boxes"></i>
          </button>
          <button class="btn btn-icon btn-primary" onclick="openEditProductModal('${p.id}')" title="${t("editProductDetails")}">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn btn-icon btn-danger" onclick="deleteProduct('${p.id}')" title="${t("deleteConfirmProduct")}">
            <i class="fas fa-trash-alt"></i>
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function populateProductCategoryDropdown(products) {
  const select = document.getElementById("product-filter-category");
  if (!select) return;

  const currentValue = select.value;
  
  // Get unique categories
  const categories = [...new Set(products.map(p => p.category))].filter(Boolean);
  
  // Keep first option (All Categories)
  select.innerHTML = `<option value="" data-translate="allCategories">${t("allCategories")}</option>`;
  
  categories.forEach(cat => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    select.appendChild(opt);
  });

  select.value = currentValue;
}

// Open modal for Adding
function openAddProductModal() {
  productsEditingId = null;
  document.getElementById("product-modal-title").textContent = t("addNewProduct");
  
  // Clear fields
  document.getElementById("prod-code").value = generateSKU();
  document.getElementById("prod-name").value = "";
  document.getElementById("prod-category").value = "";
  document.getElementById("prod-cost").value = "";
  document.getElementById("prod-selling").value = "";
  document.getElementById("prod-wholesale").value = "";
  document.getElementById("prod-stock").value = "";
  document.getElementById("prod-alert").value = "5"; // Default alert value
  
  // Reset image preview fields
  selectedProductImageBase64 = null;
  const imageInput = document.getElementById("prod-image-input");
  if (imageInput) imageInput.value = "";
  const previewImg = document.getElementById("prod-img-preview");
  const placeholder = document.getElementById("prod-img-preview-placeholder");
  if (previewImg && placeholder) {
    previewImg.src = "";
    previewImg.style.display = "none";
    placeholder.style.display = "block";
  }

  openModal("modal-product");
}

// Auto SKU generator helper
function generateSKU() {
  return "884" + Math.floor(100000 + Math.random() * 900000);
}

// Open modal for Editing
function openEditProductModal(id) {
  const products = db.getProducts();
  const prod = products.find(p => p.id === id);
  if (!prod) return;

  productsEditingId = id;
  document.getElementById("product-modal-title").textContent = t("editProductDetails");

  document.getElementById("prod-code").value = prod.code;
  document.getElementById("prod-name").value = prod.name;
  document.getElementById("prod-category").value = prod.category;
  document.getElementById("prod-cost").value = prod.costPrice;
  document.getElementById("prod-selling").value = prod.sellingPrice;
  document.getElementById("prod-wholesale").value = prod.wholesalePrice || "";
  document.getElementById("prod-stock").value = prod.stockQty;
  document.getElementById("prod-alert").value = prod.alertQty;

  // Load product image preview fields
  selectedProductImageBase64 = prod.image || null;
  const imageInput = document.getElementById("prod-image-input");
  if (imageInput) imageInput.value = "";
  
  const previewImg = document.getElementById("prod-img-preview");
  const placeholder = document.getElementById("prod-img-preview-placeholder");
  if (previewImg && placeholder) {
    if (prod.image) {
      previewImg.src = prod.image;
      previewImg.style.display = "block";
      placeholder.style.display = "none";
    } else {
      previewImg.src = "";
      previewImg.style.display = "none";
      placeholder.style.display = "block";
    }
  }

  openModal("modal-product");
}

// Save Product Form Handler
function saveProduct(event) {
  event.preventDefault();

  const code = document.getElementById("prod-code").value.trim();
  const name = document.getElementById("prod-name").value.trim();
  const category = document.getElementById("prod-category").value.trim();
  const costPrice = parseFloat(document.getElementById("prod-cost").value);
  const sellingPrice = parseFloat(document.getElementById("prod-selling").value);
  const wholesalePrice = parseFloat(document.getElementById("prod-wholesale").value);
  const stockQty = parseInt(document.getElementById("prod-stock").value);
  const alertQty = parseInt(document.getElementById("prod-alert").value);

  // Validation
  if (!code || !name || !category || isNaN(costPrice) || isNaN(sellingPrice) || isNaN(wholesalePrice) || isNaN(stockQty) || isNaN(alertQty)) {
    showToast(t("fillRequired"), "error");
    return;
  }

  const products = db.getProducts();

  if (productsEditingId === null) {
    // Add Mode
    // Check if code already exists
    if (products.some(p => p.code === code)) {
      showToast(currentLang === "kh" ? "កូដផលិតផលនេះមានរួចហើយ!" : "Product SKU already exists!", "error");
      return;
    }

    const newProd = {
      id: "P" + (products.length + 1000 + 1),
      code,
      name,
      category,
      costPrice,
      sellingPrice,
      wholesalePrice,
      stockQty,
      alertQty,
      image: selectedProductImageBase64
    };
    products.push(newProd);
    db.saveProducts(products);
    showToast(t("productAdded"), "success");
  } else {
    // Edit Mode
    const prodIdx = products.findIndex(p => p.id === productsEditingId);
    if (prodIdx !== -1) {
      // Check if SKU is duplicated with other products
      if (products.some((p, idx) => p.code === code && idx !== prodIdx)) {
        showToast(currentLang === "kh" ? "កូដផលិតផលនេះមានរួចហើយ!" : "Product SKU already exists!", "error");
        return;
      }

      products[prodIdx] = {
        ...products[prodIdx],
        code,
        name,
        category,
        costPrice,
        sellingPrice,
        wholesalePrice,
        stockQty,
        alertQty,
        image: selectedProductImageBase64
      };
      db.saveProducts(products);
      showToast(t("productUpdated"), "success");
    }
  }

  closeModal("modal-product");
  renderProducts();
}

// Delete Product
function deleteProduct(id) {
  if (!confirm(t("deleteConfirmProduct"))) return;

  let products = db.getProducts();
  products = products.filter(p => p.id !== id);
  db.saveProducts(products);

  showToast(t("productDeleted"), "success");
  renderProducts();
}

// Stock Adjustments
function openStockAdjustModal(id) {
  const products = db.getProducts();
  const prod = products.find(p => p.id === id);
  if (!prod) return;

  stockAdjustProductId = id;
  document.getElementById("stock-adjust-prod-name").textContent = prod.name;
  document.getElementById("stock-adjust-current-qty").textContent = prod.stockQty;
  document.getElementById("stock-adjust-amt").value = "";

  openModal("modal-stock-adjust");
}

function saveStockAdjustment(event) {
  event.preventDefault();

  const adjustAmt = parseInt(document.getElementById("stock-adjust-amt").value);
  if (isNaN(adjustAmt) || adjustAmt === 0) {
    showToast(t("invalidInput"), "error");
    return;
  }

  const products = db.getProducts();
  const prodIdx = products.findIndex(p => p.id === stockAdjustProductId);
  
  if (prodIdx !== -1) {
    const currentQty = products[prodIdx].stockQty;
    const newQty = currentQty + adjustAmt;

    if (newQty < 0) {
      showToast(currentLang === "kh" ? "ស្តុកមិនអាចមានតម្លៃអវិជ្ជមានទេ!" : "Stock quantity cannot be negative!", "error");
      return;
    }

    products[prodIdx].stockQty = newQty;
    db.saveProducts(products);
    showToast(t("productUpdated"), "success");
  }

  closeModal("modal-stock-adjust");
  renderProducts();
}

// Register event listeners for products page
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("product-search")?.addEventListener("input", renderProducts);
  document.getElementById("product-filter-category")?.addEventListener("change", renderProducts);
  document.getElementById("product-form")?.addEventListener("submit", saveProduct);
  document.getElementById("stock-adjust-form")?.addEventListener("submit", saveStockAdjustment);

  // File uploader handler inside product modal
  document.getElementById("prod-image-input")?.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      selectedProductImageBase64 = event.target.result;
      
      const previewImg = document.getElementById("prod-img-preview");
      const placeholder = document.getElementById("prod-img-preview-placeholder");
      if (previewImg && placeholder) {
        previewImg.src = selectedProductImageBase64;
        previewImg.style.display = "block";
        placeholder.style.display = "none";
      }
    };
    reader.readAsDataURL(file);
  });
});
