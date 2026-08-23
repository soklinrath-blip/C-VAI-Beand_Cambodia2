let cart = [];

function renderPOS() {
  const products = db.getProducts();
  const customers = db.getCustomers();
  const settings = db.getSettings();
  const exchangeRate = settings.exchangeRate || 4100;

  // 1. Render Categories Selectors
  renderPOSCategories(products);

  // 2. Render Products Grid
  renderPOSProducts(products);

  // 3. Populate Customer Dropdown
  populatePOSCustomerDropdown(customers);

  // 4. Render Cart
  renderPOSCart(exchangeRate);
}

function renderPOSCategories(products) {
  const container = document.getElementById("pos-categories-list");
  if (!container) return;

  const activeCategory = container.getAttribute("data-active") || "";
  
  // Get unique categories
  const categories = [...new Set(products.map(p => p.category))].filter(Boolean);

  let html = `<button class="btn btn-category ${activeCategory === "" ? "active" : ""}" onclick="filterPOSByCategory('')" data-translate="allCategories">${t("allCategories")}</button>`;
  
  categories.forEach(cat => {
    html += `<button class="btn btn-category ${activeCategory === cat ? "active" : ""}" onclick="filterPOSByCategory('${cat}')">${cat}</button>`;
  });

  container.innerHTML = html;
}

function filterPOSByCategory(cat) {
  const container = document.getElementById("pos-categories-list");
  if (container) {
    container.setAttribute("data-active", cat);
  }
  renderPOS();
}

function renderPOSProducts(products) {
  const grid = document.getElementById("pos-products-grid");
  if (!grid) return;

  grid.innerHTML = "";

  const searchQuery = document.getElementById("pos-search").value.toLowerCase();
  const container = document.getElementById("pos-categories-list");
  const activeCategory = container ? container.getAttribute("data-active") || "" : "";

  const filtered = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery) || p.code.toLowerCase().includes(searchQuery);
    const matchesCategory = activeCategory === "" || p.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="pos-no-products" data-translate="noData">${t("noData")}</div>`;
    return;
  }

  filtered.forEach(p => {
    const isOutOfStock = p.stockQty <= 0;
    const isLowStock = p.stockQty <= p.alertQty;
    
    // Find current quantity in cart to check against stock
    const cartItem = cart.find(item => item.productId === p.id);
    const cartQty = cartItem ? cartItem.qty : 0;
    const availableQty = p.stockQty - cartQty;
    
    const card = document.createElement("div");
    card.className = `pos-product-card ${isOutOfStock || availableQty <= 0 ? "disabled" : ""} ${isLowStock ? "low-stock" : ""}`;
    card.onclick = () => {
      if (isOutOfStock || availableQty <= 0) {
        showToast(currentLang === "kh" ? "ស្តុកមិនគ្រប់គ្រាន់ទេ!" : "Out of stock!", "error");
        return;
      }
      addToCart(p.id);
    };

    const imgHtml = p.image 
      ? `<img src="${p.image}" alt="${p.name}">`
      : `<i class="fas fa-box" style="font-size: 24px; opacity: 0.3;"></i>`;

    card.innerHTML = `
      <div class="prod-card-img-box">
        ${imgHtml}
      </div>
      <div class="prod-card-body">
        <span class="prod-card-category">${p.category}</span>
        <h4 class="prod-card-title">${p.name}</h4>
        <div class="prod-card-meta">
          <span class="prod-card-price">$${p.sellingPrice.toFixed(2)}</span>
          <span class="prod-card-stock">${currentLang === "kh" ? "ស្តុក" : "Stock"}: ${p.stockQty}</span>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });
}

function populatePOSCustomerDropdown(customers) {
  const select = document.getElementById("pos-customer-select");
  if (!select) return;

  const currentVal = select.value;
  select.innerHTML = `<option value="" data-translate="selectCustomer">${t("selectCustomer")}</option>`;

  // Group Retail Customers
  const custGroup = document.createElement("optgroup");
  custGroup.label = currentLang === "kh" ? "អតិថិជនរាយ (Retail Customers)" : "Retail Customers";
  customers.forEach(c => {
    const opt = document.createElement("option");
    opt.value = `c-${c.id}`;
    opt.textContent = `${c.name} (${c.phone})`;
    custGroup.appendChild(opt);
  });
  select.appendChild(custGroup);

  // Group Distributors
  const distributors = db.getDistributors();
  const distGroup = document.createElement("optgroup");
  distGroup.label = currentLang === "kh" ? "ដេប៉ូ/តំណាងចែកចាយ (Distributors)" : "Distributors/Depots";
  distributors.forEach(d => {
    const opt = document.createElement("option");
    opt.value = `d-${d.id}`;
    opt.textContent = `${d.name} (${d.phone})`;
    distGroup.appendChild(opt);
  });
  select.appendChild(distGroup);

  select.value = currentVal;
}

function addToCart(productId) {
  const products = db.getProducts();
  const prod = products.find(p => p.id === productId);
  if (!prod) return;

  const cartItemIndex = cart.findIndex(item => item.productId === productId);

  if (cartItemIndex > -1) {
    // Check if adding exceeds stock
    if (cart[cartItemIndex].qty >= prod.stockQty) {
      showToast(currentLang === "kh" ? "ស្តុកមិនគ្រប់គ្រាន់ទេ!" : "Insufficient stock available!", "warning");
      return;
    }
    cart[cartItemIndex].qty += 1;
  } else {
    cart.push({
      productId: prod.id,
      name: prod.name,
      category: prod.category,
      price: prod.sellingPrice,
      qty: 1
    });
  }

  // Refresh cart panel and product list to update stock badges
  const settings = db.getSettings();
  renderPOSCart(settings.exchangeRate || 4100);
  renderPOSProducts(products);
}

function updateCartQty(productId, delta) {
  const products = db.getProducts();
  const prod = products.find(p => p.id === productId);
  if (!prod) return;

  const cartItemIndex = cart.findIndex(item => item.productId === productId);
  if (cartItemIndex === -1) return;

  const newQty = cart[cartItemIndex].qty + delta;

  if (newQty <= 0) {
    cart.splice(cartItemIndex, 1);
  } else {
    // Check stock
    if (newQty > prod.stockQty) {
      showToast(currentLang === "kh" ? "ស្តុកមិនគ្រប់គ្រាន់ទេ!" : "Insufficient stock available!", "warning");
      return;
    }
    cart[cartItemIndex].qty = newQty;
  }

  const settings = db.getSettings();
  renderPOSCart(settings.exchangeRate || 4100);
  renderPOSProducts(products);
}

function removeFromCart(productId) {
  cart = cart.filter(item => item.productId !== productId);
  const settings = db.getSettings();
  renderPOSCart(settings.exchangeRate || 4100);
  renderPOSProducts(db.getProducts());
}

function clearCart() {
  cart = [];
  const settings = db.getSettings();
  renderPOSCart(settings.exchangeRate || 4100);
  renderPOSProducts(db.getProducts());
}

function renderPOSCart(exchangeRate) {
  const container = document.getElementById("pos-cart-items");
  if (!container) return;

  container.innerHTML = "";

  if (cart.length === 0) {
    container.innerHTML = `<div class="empty-cart-msg"><i class="fas fa-shopping-basket"></i><p data-translate="emptyCart">${t("emptyCart")}</p></div>`;
    updatePOSSummary(0, exchangeRate);
    return;
  }

  const products = db.getProducts();
  const customerSelectVal = document.getElementById("pos-customer-select")?.value || "";
  const isDistributor = customerSelectVal.startsWith("d-");

  let subtotal = 0;

  cart.forEach(item => {
    const prod = products.find(p => p.id === item.productId);
    // Dynamic price based on customer type
    const activePrice = (isDistributor && prod && typeof prod.wholesalePrice === "number") ? prod.wholesalePrice : prod.sellingPrice;
    
    // Save current active price into cart item to use during checkouts
    item.price = activePrice;

    const total = activePrice * item.qty;
    subtotal += total;

    const div = document.createElement("div");
    div.className = "cart-item";
    div.innerHTML = `
      <div class="cart-item-details">
        <h5 class="cart-item-title">${item.name}</h5>
        <span class="cart-item-price">$${activePrice.toFixed(2)}</span>
      </div>
      <div class="cart-item-controls">
        <button class="btn btn-icon btn-cart-dec" onclick="updateCartQty('${item.productId}', -1)"><i class="fas fa-minus"></i></button>
        <span class="cart-item-qty">${item.qty}</span>
        <button class="btn btn-icon btn-cart-inc" onclick="updateCartQty('${item.productId}', 1)"><i class="fas fa-plus"></i></button>
        <button class="btn btn-icon btn-danger" onclick="removeFromCart('${item.productId}')"><i class="fas fa-trash-alt"></i></button>
      </div>
    `;
    container.appendChild(div);
  });

  updatePOSSummary(subtotal, exchangeRate);
}

function updatePOSSummary(subtotal, exchangeRate) {
  // Get input values
  const discountPercent = parseFloat(document.getElementById("pos-discount-input").value) || 0;
  
  // Calculations
  const discountVal = parseFloat(((subtotal * discountPercent) / 100).toFixed(2));
  const taxable = subtotal - discountVal;
  const taxPercent = 10; // Default VAT 10%
  const taxVal = parseFloat((taxable * (taxPercent / 100)).toFixed(2));
  
  // Delivery Fee
  const needsDelivery = document.getElementById("pos-needs-delivery-checkbox")?.checked || false;
  const deliveryFee = needsDelivery ? (parseFloat(document.getElementById("pos-delivery-fee-input").value) || 0) : 0;

  const totalUSD = parseFloat((taxable + taxVal + deliveryFee).toFixed(2));
  const totalKHR = totalUSD * exchangeRate;

  // Update DOM text
  document.getElementById("pos-summary-subtotal").textContent = `$${subtotal.toFixed(2)}`;
  document.getElementById("pos-summary-discount").textContent = `-$${discountVal.toFixed(2)}`;
  document.getElementById("pos-summary-tax").textContent = `$${taxVal.toFixed(2)}`;
  
  const deliveryFeeSummaryEl = document.getElementById("pos-summary-delivery");
  if (deliveryFeeSummaryEl) {
    deliveryFeeSummaryEl.textContent = `$${deliveryFee.toFixed(2)}`;
  }
  
  document.getElementById("pos-total-usd").textContent = `$${totalUSD.toFixed(2)}`;
  document.getElementById("pos-total-khr").textContent = `${formatKHR(totalKHR)} ៛`;

  // Auto set cash received placeholder/values
  const cashRecInput = document.getElementById("pos-cash-received");
  if (cashRecInput && (cashRecInput.value === "" || parseFloat(cashRecInput.value) === 0)) {
    cashRecInput.placeholder = totalUSD.toFixed(2);
  }

  // Update Exchange rate subtitle
  const rateTextEl = document.getElementById("pos-exchange-rate-text");
  if (rateTextEl) {
    rateTextEl.textContent = t("exchangeRateText", { rate: exchangeRate });
  }

  // Re-calculate change return
  calculateChangeReturn(totalUSD, exchangeRate);
}

function calculateChangeReturn(totalUSD, exchangeRate) {
  const cashReceivedVal = parseFloat(document.getElementById("pos-cash-received").value) || totalUSD;
  const changeUSD = cashReceivedVal - totalUSD;
  
  const changeEl = document.getElementById("pos-change-usd");
  const changeKhrEl = document.getElementById("pos-change-khr");

  if (changeUSD < 0) {
    if (changeEl) changeEl.textContent = "-";
    if (changeKhrEl) changeKhrEl.textContent = "-";
    return;
  }

  if (changeEl) changeEl.textContent = `$${changeUSD.toFixed(2)}`;
  if (changeKhrEl) changeKhrEl.textContent = `${formatKHR(changeUSD * exchangeRate)} ៛`;
}

// POS Checkout
function checkoutPOS() {
  if (cart.length === 0) {
    showToast(t("emptyCart"), "warning");
    return;
  }

  const settings = db.getSettings();
  const exchangeRate = settings.exchangeRate || 4100;
  
  // Calculate Totals
  let subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  const discountPercent = parseFloat(document.getElementById("pos-discount-input").value) || 0;
  const discountVal = parseFloat(((subtotal * discountPercent) / 100).toFixed(2));
  const taxable = subtotal - discountVal;
  const taxVal = parseFloat((taxable * 0.1).toFixed(2)); // 10% VAT
  
  // Delivery Fee
  const needsDelivery = document.getElementById("pos-needs-delivery-checkbox")?.checked || false;
  const deliveryFee = needsDelivery ? (parseFloat(document.getElementById("pos-delivery-fee-input").value) || 0) : 0;
  
  const totalUSD = parseFloat((taxable + taxVal + deliveryFee).toFixed(2));

  const customerSelectVal = document.getElementById("pos-customer-select").value || "";
  let customerId = null;
  let distributorId = null;

  if (customerSelectVal.startsWith("c-")) {
    customerId = customerSelectVal.substring(2);
  } else if (customerSelectVal.startsWith("d-")) {
    distributorId = customerSelectVal.substring(2);
  }

  const payMethod = document.getElementById("pos-pay-method")?.value || "cash";
  const paymentStatus = document.getElementById("pos-payment-status")?.value || "paid";
  let cashReceived = totalUSD;
  let changeUSD = 0;

  if (payMethod === "credit" && distributorId) {
    // Check credit limit
    const distributors = db.getDistributors();
    const distIdx = distributors.findIndex(d => d.id === distributorId);
    
    if (distIdx !== -1) {
      const dist = distributors[distIdx];
      const remainingCredit = dist.creditLimit - dist.currentDebt;
      
      if (totalUSD > remainingCredit) {
        showToast(t("creditLimitExceeded"), "error");
        return;
      }
      
      // Update distributor debt
      distributors[distIdx].currentDebt = parseFloat((dist.currentDebt + totalUSD).toFixed(2));
      db.saveDistributors(distributors);
      
      cashReceived = 0;
      changeUSD = 0;
    }
  } else {
    // Cash payment
    if (paymentStatus === "unpaid") {
      cashReceived = 0;
      changeUSD = 0;
    } else {
      cashReceived = parseFloat(document.getElementById("pos-cash-received").value) || totalUSD;

      if (cashReceived < totalUSD) {
        showToast(currentLang === "kh" ? "ប្រាក់ទទួលបានមិនអាចតិចជាងទឹកប្រាក់ត្រូវបង់ទេ!" : "Cash received is insufficient!", "error");
        return;
      }
      changeUSD = parseFloat((cashReceived - totalUSD).toFixed(2));
    }
  }

  // 1. Reduce stocks in products DB
  const products = db.getProducts();
  cart.forEach(item => {
    const prodIdx = products.findIndex(p => p.id === item.productId);
    if (prodIdx !== -1) {
      products[prodIdx].stockQty -= item.qty;
    }
  });
  db.saveProducts(products);

  // 2. Add transaction
  const transactions = db.getTransactions();
  const txId = "TX-" + (1000 + transactions.length + 1);
  const newTx = {
    id: txId,
    date: new Date().toISOString(),
    customerId: customerSelectVal, // Store full select value (e.g. c-C001 or d-D001) for correct receipt details
    items: [...cart],
    subtotal: subtotal,
    discount: discountVal,
    tax: taxVal,
    deliveryFee: deliveryFee,
    total: totalUSD,
    cashReceived: cashReceived,
    changeReturn: changeUSD,
    exchangeRate: exchangeRate,
    paymentMethod: payMethod, // cash or credit
    paymentStatus: payMethod === "credit" ? "unpaid" : paymentStatus,
    status: "completed"
  };
  transactions.push(newTx);
  db.saveTransactions(transactions);

  // 2.1. Add delivery record if flagged
  if (needsDelivery) {
    const recipientName = document.getElementById("pos-del-name").value.trim();
    const recipientPhone = document.getElementById("pos-del-phone").value.trim();
    const recipientAddress = document.getElementById("pos-del-address").value.trim();
    const carrier = document.getElementById("pos-del-carrier").value.trim();

    if (!recipientName || !recipientPhone || !recipientAddress) {
      showToast(t("fillRequired"), "error");
      return;
    }

    const deliveries = db.getDeliveries();
    const dlId = "DL-" + (1000 + deliveries.length + 1);
    const newDl = {
      id: dlId,
      transactionId: txId,
      recipientName: recipientName,
      phone: recipientPhone,
      address: recipientAddress,
      carrier: carrier,
      trackingNo: "",
      deliveryFee: deliveryFee,
      estDate: "",
      status: "pending"
    };
    deliveries.push(newDl);
    db.saveDeliveries(deliveries);
  }

  // 3. Reset POS UI
  cart = [];
  document.getElementById("pos-discount-input").value = "0";
  document.getElementById("pos-cash-received").value = "";
  document.getElementById("pos-customer-select").value = "";
  
  const payGroup = document.getElementById("pos-pay-method-group");
  if (payGroup) payGroup.style.display = "none";
  const payMethodSelect = document.getElementById("pos-pay-method");
  if (payMethodSelect) payMethodSelect.value = "cash";
  const payStatusSelect = document.getElementById("pos-payment-status");
  if (payStatusSelect) payStatusSelect.value = "paid";

  // Reset delivery form
  const needsDeliveryCheckbox = document.getElementById("pos-needs-delivery-checkbox");
  if (needsDeliveryCheckbox) {
    needsDeliveryCheckbox.checked = false;
    const delForm = document.getElementById("pos-delivery-form");
    if (delForm) delForm.style.display = "none";
    
    // Reset toggle icon states
    const toggleBtn = document.getElementById("pos-delivery-toggle-btn");
    if (toggleBtn) toggleBtn.style.display = "none";
    const toggleIcon = document.getElementById("pos-delivery-toggle-icon");
    if (toggleIcon) toggleIcon.className = "fas fa-chevron-down";
    
    document.getElementById("pos-del-name").value = "";
    document.getElementById("pos-del-phone").value = "";
    document.getElementById("pos-del-address").value = "";
    document.getElementById("pos-del-carrier").value = "";
    document.getElementById("pos-delivery-fee-input").value = "0";
  }
  
  showToast(t("paymentSuccess"), "success");
  
  // 4. Render Invoice Receipt
  renderReceiptModal(newTx);

  // 5. Re-render POS view
  renderPOS();
}

function renderReceiptModal(tx) {
  const settings = db.getSettings();
  
  let customerName = currentLang === "kh" ? "ភ្ញៀវទូទៅ" : "Walk-in";
  let customerPhone = "-";

  if (tx.customerId) {
    if (tx.customerId.startsWith("c-")) {
      const customers = db.getCustomers();
      const customer = customers.find(c => c.id === tx.customerId.substring(2));
      if (customer) {
        customerName = customer.name;
        customerPhone = customer.phone;
      }
    } else if (tx.customerId.startsWith("d-")) {
      const distributors = db.getDistributors();
      const dist = distributors.find(d => d.id === tx.customerId.substring(2));
      if (dist) {
        customerName = dist.name;
        customerPhone = dist.phone;
      }
    } else {
      // Compatibility fallback for old transaction records
      const customers = db.getCustomers();
      const customer = customers.find(c => c.id === tx.customerId);
      if (customer) {
        customerName = customer.name;
        customerPhone = customer.phone;
      }
    }
  }

  const dateFormatted = new Date(tx.date).toLocaleString(currentLang === "kh" ? "km-KH" : "en-US");

  // Create receipt invoice markup
  const receiptHTML = `
    <div class="receipt-print-area">
      <div class="receipt-header">
        ${settings.shopLogo ? `<div style="text-align: center; margin-bottom: 8px;"><img src="${settings.shopLogo}" style="max-height: 50px; max-width: 120px; object-fit: contain;"></div>` : ""}
        <h2>${settings.shopName}</h2>
        <p>${settings.shopAddress}</p>
        <p>${currentLang === "kh" ? "ទូរស័ព្ទ" : "Phone"}: ${settings.shopPhone}</p>
        <hr class="receipt-divider">
        <h3>${t("receiptTitle")}</h3>
      </div>
      
      <!-- PAID / UNPAID stamp watermark -->
      <div class="receipt-payment-stamp-container" style="text-align: center; margin-bottom: 12px;">
        <span class="receipt-payment-stamp ${tx.paymentStatus === 'unpaid' ? 'unpaid' : 'paid'}" style="
          display: inline-block;
          font-size: 13px;
          font-weight: 800;
          text-transform: uppercase;
          padding: 4px 14px;
          border: 2px solid;
          border-radius: 4px;
          letter-spacing: 0.5px;
          transform: rotate(-2deg);
          ${tx.paymentStatus === 'unpaid' 
            ? 'color: #ef4444; border-color: #ef4444; background: rgba(239, 68, 68, 0.05);' 
            : 'color: #22c55e; border-color: #22c55e; background: rgba(34, 197, 94, 0.05);'}
        ">
          ${tx.paymentStatus === 'unpaid' ? 'UNPAID / មិនទាន់ទូទាត់' : 'PAID / បានទូទាត់'}
        </span>
      </div>
      
      <div class="receipt-meta">
        <div><strong>${t("receiptNumber")}:</strong> ${tx.id}</div>
        <div><strong>${t("date")}:</strong> ${dateFormatted}</div>
        <div><strong>${t("customers")}:</strong> ${customerName} (${customerPhone})</div>
      </div>
      
      <hr class="receipt-divider">
      
      <table class="receipt-table">
        <thead>
          <tr>
            <th>${t("productName")}</th>
            <th class="text-center">${t("qty")}</th>
            <th class="text-right">${t("price")}</th>
            <th class="text-right">${t("amount")}</th>
          </tr>
        </thead>
        <tbody>
          ${tx.items.map(item => `
            <tr>
              <td>${item.name}</td>
              <td class="text-center">${item.qty}</td>
              <td class="text-right">$${item.price.toFixed(2)}</td>
              <td class="text-right">$${item.total ? item.total.toFixed(2) : (item.price * item.qty).toFixed(2)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
      
      <hr class="receipt-divider">
      
      <div class="receipt-totals">
        <div class="receipt-total-row">
          <span>${t("subtotal")}:</span>
          <span>$${tx.subtotal.toFixed(2)}</span>
        </div>
        ${tx.discount > 0 ? `
        <div class="receipt-total-row text-danger">
          <span>${t("discount")}:</span>
          <span>-$${tx.discount.toFixed(2)}</span>
        </div>
        ` : ""}
        <div class="receipt-total-row">
          <span>${t("tax")}:</span>
          <span>$${tx.tax.toFixed(2)}</span>
        </div>
        ${tx.deliveryFee > 0 ? `
        <div class="receipt-total-row">
          <span>${t("deliveryFee")}:</span>
          <span>$${tx.deliveryFee.toFixed(2)}</span>
        </div>
        ` : ""}
        <div class="receipt-total-row grand-total">
          <span>${t("totalPayable")} (USD):</span>
          <span>$${tx.total.toFixed(2)}</span>
        </div>
        <div class="receipt-total-row grand-total">
          <span>${t("totalPayable")} (KHR):</span>
          <span>${formatKHR(tx.total * tx.exchangeRate)} ៛</span>
        </div>
        <hr class="receipt-divider border-dashed">
        ${tx.paymentMethod === "credit" ? `
        <div class="receipt-total-row text-danger font-semibold">
          <span>${t("payCredit")}:</span>
          <span>$${tx.total.toFixed(2)}</span>
        </div>
        ` : `
        <div class="receipt-total-row">
          <span>${t("cashReceived")} ($):</span>
          <span>$${tx.cashReceived.toFixed(2)}</span>
        </div>
        <div class="receipt-total-row">
          <span>${t("changeReturn")} ($):</span>
          <span>$${tx.changeReturn.toFixed(2)}</span>
        </div>
        <div class="receipt-total-row">
          <span>${t("changeReturn")} (៛):</span>
          <span>${formatKHR(tx.changeReturn * tx.exchangeRate)} ៛</span>
        </div>
        `}
      </div>
      
      <hr class="receipt-divider">
      ${settings.khqrEnabled && settings.khqrImage ? `
      <div class="receipt-khqr-section" style="text-align: center; margin: 15px 0; padding: 10px; background: rgba(255,255,255,0.03); border-radius: 8px; border: 1px solid var(--border-color);">
        <p style="font-size: 11px; font-weight: 600; text-transform: uppercase; margin-bottom: 8px; letter-spacing: 0.5px; color: var(--text-muted);">${t("scanToPay")}</p>
        <img src="${settings.khqrImage}" style="width: 130px; height: 130px; object-fit: contain; margin: 0 auto 8px auto; display: block; border: 1px solid var(--border-color); padding: 4px; background: #fff; border-radius: 4px;">
        <p style="font-size: 11px; margin: 0; line-height: 1.3; font-weight: 600; color: var(--text-primary);">${settings.khqrAccountName}</p>
        <p style="font-size: 10px; margin: 0; color: var(--text-muted);">${settings.khqrAccountNumber}</p>
      </div>
      <hr class="receipt-divider">
      ` : ""}
      <div class="receipt-footer">
        <p>${settings.receiptFooter}</p>
        <small>Exchange Rate: $1 = ${tx.exchangeRate} KHR</small>
      </div>
    </div>
  `;

  document.getElementById("receipt-modal-body").innerHTML = receiptHTML;
  openModal("modal-receipt");
}

function downloadReceiptAsImage() {
  const receiptArea = document.querySelector(".receipt-print-area");
  if (!receiptArea) return;

  showToast(currentLang === "kh" ? "កំពុងបង្កើតរូបភាពវិក្កយបត្រ..." : "Generating receipt image...", "info");

  // Temporarily force white background and high contrast for capture
  html2canvas(receiptArea, {
    scale: 2, // High resolution for crisp scanning
    backgroundColor: "#ffffff",
    useCORS: true,
    logging: false
  }).then(canvas => {
    // Get receipt ID
    const receiptIdText = document.getElementById("receipt-id")?.textContent || "INV-RECEIPT";
    
    const link = document.createElement("a");
    link.download = `Receipt_${receiptIdText}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast(t("receiptSavedImage"), "success");
  }).catch(err => {
    console.error("html2canvas capture error:", err);
    showToast("Failed to save image", "error");
  });
}

function printReceipt() {
  const printContents = document.querySelector(".receipt-print-area").innerHTML;
  const originalContents = document.body.innerHTML;

  // Open temporary print window to avoid styling issues
  const printWindow = window.open("", "_blank");
  printWindow.document.write(`
    <html>
      <head>
        <title>Receipt Print</title>
        <style>
          body {
            font-family: 'Kantumruy Pro', 'Inter', sans-serif;
            padding: 20px;
            width: 80mm; /* Standard receipt width */
            margin: 0 auto;
            color: #000;
          }
          .receipt-header { text-align: center; margin-bottom: 10px; }
          .receipt-header h2 { margin: 0 0 5px 0; font-size: 18px; }
          .receipt-header p { margin: 0 0 2px 0; font-size: 11px; }
          .receipt-header h3 { margin: 10px 0 5px 0; font-size: 14px; text-transform: uppercase; }
          .receipt-divider { border: 0; border-top: 1px solid #000; margin: 10px 0; }
          .receipt-divider.border-dashed { border-top: 1px dashed #000; }
          .receipt-meta { font-size: 11px; line-height: 1.4; margin-bottom: 10px; }
          .receipt-table { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 10px; }
          .receipt-table th { text-align: left; border-bottom: 1px solid #000; padding: 3px 0; }
          .receipt-table td { padding: 4px 0; vertical-align: top; }
          .text-center { text-align: center; }
          .text-right { text-align: right; }
          .receipt-totals { font-size: 11px; }
          .receipt-total-row { display: flex; justify-content: space-between; padding: 2px 0; }
          .receipt-total-row.grand-total { font-weight: bold; font-size: 12px; }
          .receipt-footer { text-align: center; font-size: 10px; margin-top: 15px; }
          .receipt-footer p { margin: 0 0 5px 0; }
          .receipt-khqr-section { text-align: center; margin: 12px 0; }
          .receipt-khqr-section p { margin: 0 0 3px 0; font-size: 10px; }
          .receipt-khqr-section img { width: 120px; height: 120px; display: block; margin: 0 auto 6px auto; object-fit: contain; }
        </style>
      </head>
      <body>
        ${printContents}
        <script>
          window.onload = function() {
            window.print();
            window.close();
          }
        </script>
      </body>
    </html>
  `);
  printWindow.document.close();
}

function autoFillPOSDelivery() {
  const customerSelectVal = document.getElementById("pos-customer-select")?.value || "";
  const nameInput = document.getElementById("pos-del-name");
  const phoneInput = document.getElementById("pos-del-phone");
  const addressInput = document.getElementById("pos-del-address");

  if (!nameInput || !phoneInput || !addressInput) return;

  if (!customerSelectVal) {
    nameInput.value = "";
    phoneInput.value = "";
    addressInput.value = "";
    return;
  }
  
  if (customerSelectVal.startsWith("c-")) {
    const custId = customerSelectVal.substring(2);
    const customers = db.getCustomers();
    const cust = customers.find(c => c.id === custId);
    if (cust) {
      nameInput.value = cust.name;
      phoneInput.value = cust.phone;
      addressInput.value = cust.address + (cust.deliveryLocation ? ` (${cust.deliveryLocation})` : "");
    }
  } else if (customerSelectVal.startsWith("d-")) {
    const distId = customerSelectVal.substring(2);
    const distributors = db.getDistributors();
    const dist = distributors.find(d => d.id === distId);
    if (dist) {
      nameInput.value = dist.contact;
      phoneInput.value = dist.phone;
      addressInput.value = dist.address;
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("pos-search")?.addEventListener("input", () => {
    renderPOSProducts(db.getProducts());
  });

  document.getElementById("pos-discount-input")?.addEventListener("input", () => {
    const settings = db.getSettings();
    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
    updatePOSSummary(subtotal, settings.exchangeRate || 4100);
  });

  document.getElementById("pos-cash-received")?.addEventListener("input", () => {
    const settings = db.getSettings();
    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
    updatePOSSummary(subtotal, settings.exchangeRate || 4100);
  });

  document.getElementById("btn-pos-checkout")?.addEventListener("click", checkoutPOS);
  document.getElementById("btn-pos-clear")?.addEventListener("click", clearCart);
  document.getElementById("btn-print-receipt")?.addEventListener("click", printReceipt);
  document.getElementById("btn-save-receipt-img")?.addEventListener("click", downloadReceiptAsImage);
  
  document.getElementById("pos-customer-select")?.addEventListener("change", (e) => {
    const val = e.target.value || "";
    const isDist = val.startsWith("d-");
    const payGroup = document.getElementById("pos-pay-method-group");
    const payMethodSelect = document.getElementById("pos-pay-method");
    
    if (payGroup) payGroup.style.display = isDist ? "block" : "none";
    if (payMethodSelect && !isDist) payMethodSelect.value = "cash";

    // Auto fill delivery inputs if checkout is flagged for shipping
    if (document.getElementById("pos-needs-delivery-checkbox")?.checked) {
      autoFillPOSDelivery();
    }

    const settings = db.getSettings();
    renderPOSCart(settings.exchangeRate || 4100);
  });

  document.getElementById("pos-needs-delivery-checkbox")?.addEventListener("change", (e) => {
    const delForm = document.getElementById("pos-delivery-form");
    const toggleBtn = document.getElementById("pos-delivery-toggle-btn");
    const toggleIcon = document.getElementById("pos-delivery-toggle-icon");
    
    if (e.target.checked) {
      if (delForm) delForm.style.display = "block";
      if (toggleBtn) toggleBtn.style.display = "block";
      if (toggleIcon) toggleIcon.className = "fas fa-chevron-up";
      autoFillPOSDelivery();
    } else {
      if (delForm) delForm.style.display = "none";
      if (toggleBtn) toggleBtn.style.display = "none";
      if (toggleIcon) toggleIcon.className = "fas fa-chevron-down";
    }
    
    const settings = db.getSettings();
    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
    updatePOSSummary(subtotal, settings.exchangeRate || 4100);
  });

  document.getElementById("pos-delivery-toggle-btn")?.addEventListener("click", () => {
    const delForm = document.getElementById("pos-delivery-form");
    const toggleIcon = document.getElementById("pos-delivery-toggle-icon");
    if (!delForm || !toggleIcon) return;
    
    const isCollapsed = delForm.style.display === "none";
    if (isCollapsed) {
      delForm.style.display = "block";
      toggleIcon.className = "fas fa-chevron-up";
    } else {
      delForm.style.display = "none";
      toggleIcon.className = "fas fa-chevron-down";
    }
  });

  document.getElementById("pos-delivery-fee-input")?.addEventListener("input", () => {
    const settings = db.getSettings();
    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
    updatePOSSummary(subtotal, settings.exchangeRate || 4100);
  });
});
