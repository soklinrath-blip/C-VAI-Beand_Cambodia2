// Initialize Supabase Client
const SUPABASE_URL = "https://cgqkdvfkskyyzpggokns.supabase.co";
// Please replace this placeholder with your actual long public anon key from Supabase settings
const SUPABASE_KEY = "YOUR_ACTUAL_LONG_ANON_KEY"; 

let supabaseClient = null;
if (typeof supabase !== 'undefined') {
  supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
}

const DB_KEYS = {
  PRODUCTS: "sales_mgr_products",
  CUSTOMERS: "sales_mgr_customers",
  DISTRIBUTORS: "sales_mgr_distributors",
  DELIVERIES: "sales_mgr_deliveries",
  TRANSACTIONS: "sales_mgr_transactions",
  SETTINGS: "sales_mgr_settings",
  LANG: "sales_mgr_lang"
};

const DEFAULT_SETTINGS = {
  shopName: "ហាងលក់ទំនិញ ទាន់សម័យ",
  shopPhone: "012 345 678",
  shopAddress: "ផ្ទះលេខ ១២, ផ្លូវ ២៧១, ភ្នំពេញ",
  receiptFooter: "សូមអរគុណ! សូមអញ្ជើញមកពិសោធន៍ម្តងទៀត!",
  exchangeRate: 4100,
  khqrEnabled: false,
  khqrAccountName: "SOKH CHEA",
  khqrAccountNumber: "012 345 678",
  khqrImage: "",
  shopLogo: ""
};

const DEMO_PRODUCTS = [
  { id: "P001", code: "884000101", name: "ស្រាបៀរ អង្គរ (កំប៉ុង)", category: "Drinks", costPrice: 0.55, sellingPrice: 0.75, wholesalePrice: 0.62, stockQty: 120, alertQty: 20 },
  { id: "P002", code: "884000102", name: "កាហ្វេទឹកដោះគោទឹកកក", category: "Drinks", costPrice: 0.60, sellingPrice: 1.25, wholesalePrice: 0.90, stockQty: 5, alertQty: 10 }, // Low stock
  { id: "P003", code: "884000103", name: "ទឹកសុទ្ធ វីតាល់ 500ml", category: "Drinks", costPrice: 0.12, sellingPrice: 0.25, wholesalePrice: 0.18, stockQty: 240, alertQty: 30 },
  { id: "P004", code: "884000104", name: "ទឹកក្រូច កូកាកូឡា 330ml", category: "Drinks", costPrice: 0.35, sellingPrice: 0.50, wholesalePrice: 0.42, stockQty: 80, alertQty: 15 },
  { id: "P005", code: "884000105", name: "មីឆា សាច់គោ (លតឆា)", category: "Food", costPrice: 1.10, sellingPrice: 2.00, wholesalePrice: 1.50, stockQty: 50, alertQty: 10 },
  { id: "P006", code: "884000106", name: "បាយឆា ម្រេចកំពត", category: "Food", costPrice: 1.30, sellingPrice: 2.50, wholesalePrice: 1.80, stockQty: 40, alertQty: 8 },
  { id: "P007", code: "884000107", name: "នំប៉័ង សាច់ប៉ាតេ", category: "Food", costPrice: 0.70, sellingPrice: 1.20, wholesalePrice: 0.90, stockQty: 3, alertQty: 10 }, // Low stock
  { id: "P008", code: "884000108", name: "ខ្ទឹមស កំពត 1kg", category: "Groceries", costPrice: 2.10, sellingPrice: 3.50, wholesalePrice: 2.70, stockQty: 15, alertQty: 5 },
  { id: "P009", code: "884000109", name: "អង្ករផ្ការំដួល 5kg", category: "Groceries", costPrice: 4.50, sellingPrice: 6.50, wholesalePrice: 5.30, stockQty: 25, alertQty: 5 },
  { id: "P010", code: "884000110", name: "ចង្រ្កានអគ្គិសនី Philips", category: "Electronics", costPrice: 22.00, sellingPrice: 35.00, wholesalePrice: 28.00, stockQty: 8, alertQty: 2 },
  { id: "P011", code: "884000111", name: "កង្ហារ សែនគី 16អ៊ីញ", category: "Electronics", costPrice: 11.50, sellingPrice: 18.00, wholesalePrice: 14.50, stockQty: 12, alertQty: 3 },
  { id: "P012", code: "884000112", name: "អំពូល LED 12W Phillips", category: "Electronics", costPrice: 1.20, sellingPrice: 2.50, wholesalePrice: 1.80, stockQty: 1, alertQty: 5 } // Low stock
];

const DEMO_CUSTOMERS = [
  { id: "C001", name: "សុខ ជា", phone: "099 888 777", deliveryLocation: "ភ្នំពេញ (ជិតផ្សារទំនើប អ៊ីអន១)", address: "ផ្ទះលេខ ១២, ផ្លូវ ៣៦០, បឹងកេងកង, ភ្នំពេញ" },
  { id: "C002", name: "ចាន់ ធី", phone: "088 777 666", deliveryLocation: "សៀមរាប (ជិតវត្ដបូព៌)", address: "ភូមិវត្ដបូព៌, សង្កាត់សាលាកំរើក, ក្រុងសៀមរាប" },
  { id: "C003", name: "បូរ៉ា វីរៈ", phone: "012 333 444", deliveryLocation: "បាត់ដំបង (ជិតសាលាឌីអាយធី)", address: "ផ្លូវលេខ ៣, សង្កាត់ស្វាយប៉ោ, ក្រុងបាត់ដំបង" },
  { id: "C004", name: "ស្រីអូន ម៉ៅ", phone: "077 555 444", deliveryLocation: "កំពត (ទល់មុខរង្វង់មូលធុរេន)", address: "ភូមិត្រពាំងធំ, សង្កាត់កំពង់បាយ, ក្រុងកំពត" }
];

const DEMO_DISTRIBUTORS = [
  { id: "D001", name: "ដេប៉ូ ហេង ហេង (ភ្នំពេញ)", contact: "លឹម ហេង", phone: "012 999 888", address: "ខណ្ឌសែនសុខ, ភ្នំពេញ", creditLimit: 1500.00, currentDebt: 320.00 },
  { id: "D002", name: "តំណាងចែកចាយ ខេត្តសៀមរាប", contact: "ស៊ិន ចាន់ថា", phone: "098 777 888", address: "ក្រុងសៀមរាប, សៀមរាប", creditLimit: 3000.00, currentDebt: 0.00 },
  { id: "D003", name: "ដេប៉ូ បូរី វឌ្ឍនៈ (បាត់ដំបង)", contact: "ខៀវ វឌ្ឍនៈ", phone: "077 555 666", address: "ក្រុងបាត់ដំបង, បាត់ដំបង", creditLimit: 800.00, currentDebt: 720.00 }
];

const DEMO_DELIVERIES = [
  { id: "DL-1001", transactionId: "TX-1002", recipientName: "ចាន់ ធី", phone: "088 777 666", address: "ក្រុងសៀមរាប, ផ្លូវជាតិលេខ៦, សៀមរាប", carrier: "J&T Express", trackingNo: "JT9988112", deliveryFee: 2.50, estDate: "2026-08-20", status: "delivered" },
  { id: "DL-1002", transactionId: "TX-1004", recipientName: "បូរ៉ា វីរៈ", phone: "012 333 444", address: "ក្រុងបាត់ដំបង, សង្កាត់ស្វាយប៉ោ, បាត់ដំបង", carrier: "វីរៈប៊ុនថាំ (VET)", trackingNo: "VET5556667", deliveryFee: 3.00, estDate: "2026-08-21", status: "in_transit" },
  { id: "DL-1003", transactionId: "TX-1006", recipientName: "សុខ ជា", phone: "099 888 777", address: "ផ្ទះលេខ ១២, ផ្លូវ ៣៦០, បឹងកេងកង, ភ្នំពេញ", carrier: "Grab Express", trackingNo: "GRB-778899", deliveryFee: 1.50, estDate: "2026-08-19", status: "pending" }
];

// Generate realistic transactions for the past 7 days to make the charts look live and beautiful immediately.
function generateDemoTransactions() {
  const transactions = [];
  const now = new Date();
  const customerIds = ["c-C001", "c-C002", "d-D001", "d-D003", null];

  // Helper to format dates
  const getPastDateString = (daysAgo) => {
    const d = new Date();
    d.setDate(now.getDate() - daysAgo);
    return d.toISOString();
  };

  // 7 days ago until today
  for (let i = 6; i >= 0; i--) {
    // Generate 2-5 transactions per day
    const numTx = Math.floor(Math.random() * 4) + 2; 
    const dateStr = getPastDateString(i);
    
    for (let t = 0; t < numTx; t++) {
      const txId = "TX-" + (1000 + transactions.length + 1);
      const txDate = new Date(dateStr);
      txDate.setHours(8 + Math.floor(Math.random() * 12), Math.floor(Math.random() * 60));
      
      const customerId = customerIds[Math.floor(Math.random() * customerIds.length)];
      
      const items = [];
      const itemTypesCount = Math.floor(Math.random() * 3) + 1;
      let subtotal = 0;
      
      const usedIndices = new Set();
      for (let k = 0; k < itemTypesCount; k++) {
        let pIdx;
        do {
          pIdx = Math.floor(Math.random() * DEMO_PRODUCTS.length);
        } while (usedIndices.has(pIdx));
        usedIndices.add(pIdx);
        
        const prod = DEMO_PRODUCTS[pIdx];
        const qty = Math.floor(Math.random() * 3) + 1;
        
        // Price switching mock
        const isDist = customerId && customerId.startsWith("d-");
        const price = isDist ? prod.wholesalePrice : prod.sellingPrice;
        const total = price * qty;
        
        items.push({
          productId: prod.id,
          name: prod.name,
          category: prod.category,
          price: price,
          qty: qty,
          total: total
        });
        subtotal += total;
      }
      
      const discountPercent = Math.random() > 0.8 ? 10 : 0;
      const discount = parseFloat(((subtotal * discountPercent) / 100).toFixed(2));
      const taxable = subtotal - discount;
      const tax = parseFloat((taxable * 0.1).toFixed(2));
      
      // Delivery fee simulation
      const hasDelivery = Math.random() > 0.7;
      const deliveryFee = hasDelivery ? (Math.random() > 0.5 ? 2.50 : 3.00) : 0.00;
      
      const total = parseFloat((taxable + tax + deliveryFee).toFixed(2));
      
      const isCredit = customerId && customerId.startsWith("d-") && Math.random() > 0.5;
      const payMethod = isCredit ? "credit" : "cash";
      
      const cashReceived = isCredit ? 0 : Math.ceil(total);
      const changeReturn = isCredit ? 0 : parseFloat((cashReceived - total).toFixed(2));

      transactions.push({
        id: txId,
        date: txDate.toISOString(),
        customerId: customerId,
        items: items,
        subtotal: subtotal,
        discount: discount,
        tax: tax,
        deliveryFee: deliveryFee,
        total: total,
        cashReceived: cashReceived,
        changeReturn: changeReturn,
        exchangeRate: 4100,
        paymentMethod: payMethod,
        status: "completed"
      });
    }
  }
  return transactions;
}

// In-Memory Database Cache State
const dbState = {
  products: null,
  customers: null,
  distributors: null,
  deliveries: null,
  transactions: null,
  settings: null,
  lang: null
};

const db = {
  // Read state from memory or localStorage fallback
  getData(key, fallback = []) {
    const stateKey = key.replace("sales_mgr_", "");
    if (dbState[stateKey] !== undefined && dbState[stateKey] !== null) {
      return dbState[stateKey];
    }
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : fallback;
    } catch (e) {
      console.error("Database read error for key: " + key, e);
      return fallback;
    }
  },
  
  setData(key, data) {
    const stateKey = key.replace("sales_mgr_", "");
    dbState[stateKey] = data;
    
    // Backup to localStorage for offline robustness
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (e) {
      console.error("Database write error for key: " + key, e);
    }
    
    // Sync to Python server file database
    this.syncToServer();
    return true;
  },

  // Specific helpers
  getProducts() {
    return this.getData(DB_KEYS.PRODUCTS, []);
  },
  saveProducts(products) {
    return this.setData(DB_KEYS.PRODUCTS, products);
  },

  getCustomers() {
    return this.getData(DB_KEYS.CUSTOMERS, []);
  },
  saveCustomers(customers) {
    return this.setData(DB_KEYS.CUSTOMERS, customers);
  },

  getDistributors() {
    return this.getData(DB_KEYS.DISTRIBUTORS, []);
  },
  saveDistributors(distributors) {
    return this.setData(DB_KEYS.DISTRIBUTORS, distributors);
  },

  getDeliveries() {
    return this.getData(DB_KEYS.DELIVERIES, []);
  },
  saveDeliveries(deliveries) {
    return this.setData(DB_KEYS.DELIVERIES, deliveries);
  },

  getTransactions() {
    return this.getData(DB_KEYS.TRANSACTIONS, []);
  },
  saveTransactions(transactions) {
    return this.setData(DB_KEYS.TRANSACTIONS, transactions);
  },

  getSettings() {
    return this.getData(DB_KEYS.SETTINGS, DEFAULT_SETTINGS);
  },
  saveSettings(settings) {
    return this.setData(DB_KEYS.SETTINGS, settings);
  },

  getLang() {
    return localStorage.getItem(DB_KEYS.LANG) || "kh";
  },
  saveLang(lang) {
    dbState.lang = lang;
    localStorage.setItem(DB_KEYS.LANG, lang);
    this.syncToServer();
  },

  // Asynchronous server-level initialization
  async initializeAsync() {
    try {
      if (!supabaseClient) {
        throw new Error("Supabase client is not initialized.");
      }
      
      const { data, error } = await supabaseClient
        .from('shop_data')
        .select('data')
        .eq('id', 1)
        .single();
        
      if (error) throw error;
      
      const payload = data ? data.data : {};
      
      // If the Supabase database is blank, sync local fallback values to server
      if (Object.keys(payload).length === 0) {
        this.initializeLocalAndSync();
      } else {
        // Hydrate in-memory state cache
        dbState.products = payload.products || null;
        dbState.customers = payload.customers || null;
        dbState.distributors = payload.distributors || null;
        dbState.deliveries = payload.deliveries || null;
        dbState.transactions = payload.transactions || null;
        dbState.settings = payload.settings || null;
        dbState.lang = payload.lang || null;
        
        // Re-sync local storage cache to match server file database
        if (payload.products) localStorage.setItem(DB_KEYS.PRODUCTS, JSON.stringify(payload.products));
        if (payload.customers) localStorage.setItem(DB_KEYS.CUSTOMERS, JSON.stringify(payload.customers));
        if (payload.distributors) localStorage.setItem(DB_KEYS.DISTRIBUTORS, JSON.stringify(payload.distributors));
        if (payload.deliveries) localStorage.setItem(DB_KEYS.DELIVERIES, JSON.stringify(payload.deliveries));
        if (payload.transactions) localStorage.setItem(DB_KEYS.TRANSACTIONS, JSON.stringify(payload.transactions));
        if (payload.settings) localStorage.setItem(DB_KEYS.SETTINGS, JSON.stringify(payload.settings));
        if (payload.lang) localStorage.setItem(DB_KEYS.LANG, payload.lang);
      }
    } catch (e) {
      console.warn("Supabase API connection failed. Falling back to local browser storage.", e);
      this.initializeLocalFallback();
    }
  },

  initializeLocalAndSync() {
    this.initializeLocalFallback();
    this.syncToServer();
  },

  initializeLocalFallback() {
    if (!localStorage.getItem(DB_KEYS.SETTINGS)) {
      localStorage.setItem(DB_KEYS.SETTINGS, JSON.stringify(DEFAULT_SETTINGS));
    }
    if (!localStorage.getItem(DB_KEYS.PRODUCTS)) {
      localStorage.setItem(DB_KEYS.PRODUCTS, JSON.stringify(DEMO_PRODUCTS));
    }
    if (!localStorage.getItem(DB_KEYS.CUSTOMERS)) {
      localStorage.setItem(DB_KEYS.CUSTOMERS, JSON.stringify(DEMO_CUSTOMERS));
    }
    if (!localStorage.getItem(DB_KEYS.DISTRIBUTORS)) {
      localStorage.setItem(DB_KEYS.DISTRIBUTORS, JSON.stringify(DEMO_DISTRIBUTORS));
    }
    if (!localStorage.getItem(DB_KEYS.DELIVERIES)) {
      localStorage.setItem(DB_KEYS.DELIVERIES, JSON.stringify(DEMO_DELIVERIES));
    }
    if (!localStorage.getItem(DB_KEYS.TRANSACTIONS)) {
      localStorage.setItem(DB_KEYS.TRANSACTIONS, JSON.stringify(generateDemoTransactions()));
    }
    if (!localStorage.getItem(DB_KEYS.LANG)) {
      localStorage.setItem(DB_KEYS.LANG, "kh");
    }

    // Hydrate memory cache from local storage cache
    dbState.products = JSON.parse(localStorage.getItem(DB_KEYS.PRODUCTS));
    dbState.customers = JSON.parse(localStorage.getItem(DB_KEYS.CUSTOMERS));
    dbState.distributors = JSON.parse(localStorage.getItem(DB_KEYS.DISTRIBUTORS));
    dbState.deliveries = JSON.parse(localStorage.getItem(DB_KEYS.DELIVERIES));
    dbState.transactions = JSON.parse(localStorage.getItem(DB_KEYS.TRANSACTIONS));
    dbState.settings = JSON.parse(localStorage.getItem(DB_KEYS.SETTINGS));
    dbState.lang = localStorage.getItem(DB_KEYS.LANG);
  },

  // Save state throttle to prevent spamming write-file requests
  syncToServerTimer: null,
  syncToServer() {
    if (this.syncToServerTimer) clearTimeout(this.syncToServerTimer);
    
    this.syncToServerTimer = setTimeout(async () => {
      const payload = {
        products: dbState.products || this.getProducts(),
        customers: dbState.customers || this.getCustomers(),
        distributors: dbState.distributors || this.getDistributors(),
        deliveries: dbState.deliveries || this.getDeliveries(),
        transactions: dbState.transactions || this.getTransactions(),
        settings: dbState.settings || this.getSettings(),
        lang: dbState.lang || this.getLang()
      };
      
      try {
        if (!supabaseClient) {
          throw new Error("Supabase client is not initialized.");
        }
        
        const { error } = await supabaseClient
          .from('shop_data')
          .update({ data: payload })
          .eq('id', 1);
          
        if (error) throw error;
        console.log("Data successfully synced with Supabase!");
      } catch (e) {
        console.warn("Unable to sync state to Supabase database. Offline mode active.", e);
      }
    }, 400);
  },

  loadDemo() {
    dbState.settings = DEFAULT_SETTINGS;
    dbState.products = DEMO_PRODUCTS;
    dbState.customers = DEMO_CUSTOMERS;
    dbState.distributors = DEMO_DISTRIBUTORS;
    dbState.deliveries = DEMO_DELIVERIES;
    dbState.transactions = generateDemoTransactions();
    dbState.lang = "kh";

    localStorage.setItem(DB_KEYS.SETTINGS, JSON.stringify(DEFAULT_SETTINGS));
    localStorage.setItem(DB_KEYS.PRODUCTS, JSON.stringify(DEMO_PRODUCTS));
    localStorage.setItem(DB_KEYS.CUSTOMERS, JSON.stringify(DEMO_CUSTOMERS));
    localStorage.setItem(DB_KEYS.DISTRIBUTORS, JSON.stringify(DEMO_DISTRIBUTORS));
    localStorage.setItem(DB_KEYS.DELIVERIES, JSON.stringify(DEMO_DELIVERIES));
    localStorage.setItem(DB_KEYS.TRANSACTIONS, JSON.stringify(dbState.transactions));
    localStorage.setItem(DB_KEYS.LANG, "kh");
    
    this.syncToServer();
    setTimeout(() => {
      window.location.reload();
    }, 300);
  },

  reset() {
    localStorage.removeItem(DB_KEYS.PRODUCTS);
    localStorage.removeItem(DB_KEYS.CUSTOMERS);
    localStorage.removeItem(DB_KEYS.DISTRIBUTORS);
    localStorage.removeItem(DB_KEYS.DELIVERIES);
    localStorage.removeItem(DB_KEYS.TRANSACTIONS);
    localStorage.removeItem(DB_KEYS.SETTINGS);
    localStorage.removeItem(DB_KEYS.LANG);
    
    // Clear on server by sending empty payload
    dbState.products = null;
    dbState.customers = null;
    dbState.distributors = null;
    dbState.deliveries = null;
    dbState.transactions = null;
    dbState.settings = null;
    dbState.lang = null;
    
    this.syncToServer();
    setTimeout(() => {
      window.location.reload();
    }, 300);
  }
};

// Initialize fallback state immediately on load so variables are present at DOM load
db.initializeLocalFallback();
