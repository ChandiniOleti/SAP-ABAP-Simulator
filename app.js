// Mock Database Setup
const DEFAULT_ORDERS = [
  {
    order_id: "SO00000001",
    cust_name: "TATA Motors Logistics",
    prod_name: "Heavy-Duty Hydraulic Pump",
    quantity: 5,
    price: 45000.00,
    total_amount: 225000.00,
    order_date: "2026-06-20"
  },
  {
    order_id: "SO00000002",
    cust_name: "Reliance Power Corp",
    prod_name: "Siemens Turbine Rotor",
    quantity: 1,
    price: 780000.00,
    total_amount: 780000.00,
    order_date: "2026-06-22"
  },
  {
    order_id: "SO00000003",
    cust_name: "Infosys Campus Dev",
    prod_name: "VRF Air Conditioning System",
    quantity: 12,
    price: 95000.00,
    total_amount: 1140000.00,
    order_date: "2026-06-24"
  }
];

// Initialize DB from LocalStorage
let salesOrders = JSON.parse(localStorage.getItem('abap_sales_orders'));
if (!salesOrders || salesOrders.length === 0) {
  salesOrders = [...DEFAULT_ORDERS];
  localStorage.setItem('abap_sales_orders', JSON.stringify(salesOrders));
}

// Active TCode tracking
let currentTCode = "VA01";

// Mapping from TCode to DOM Screens
const SCREENS = {
  "HOME": { id: "screen-home", title: "SAP Easy Access", code: "dictionary" },
  "SE11": { id: "screen-se11", title: "ABAP Dictionary: Table ZSALES_ORDER", code: "dictionary" },
  "VA01": { id: "screen-va01", title: "Create Sales Order", code: "modulepool" },
  "SE16N": { id: "screen-se16n", title: "ALV Grid: Display Table ZSALES_ORDER", code: "alvreport" },
  "ZSMART_INVOICE": { id: "screen-smartform", title: "Smart Forms: Print Invoice ZSMART_INVOICE", code: "smartform" }
};

// Interview Tips mapped to code snippets
const INTERVIEW_TIPS = {
  dictionary: "SE11 is the ABAP Dictionary. Explain how you created ZSALES_ORDER as a transparent table, defined fields, data elements (like ZORDER_ID), and underlying domains to enforce data types and reuse schemas.",
  modulepool: "VA01 uses a Module Pool program (dialog programming). Explain that screen processing is split into PBO (Process Before Output) for interface preparation, and PAI (Process After Input) for responding to buttons (e.g. SAVE commands that INSERT data).",
  alvreport: "ZSALES_ORDER_REPORT is an ALV report. Explain how you used CL_SALV_TABLE=>FACTORY to instantiate the modern ALV grid, and how you customized columns, enabled standard sorting/filtering, and set labels dynamically.",
  smartform: "Explain that Smart Forms are used for printing business documents. Describe the flow: fetching data in a driver program, dynamically retrieving the function module name using SSF_FUNCTION_MODULE_NAME, and calling it to render the invoice page."
};

// DOM Elements
const commandInput = document.getElementById("sap-command-input");
const commandBtn = document.getElementById("sap-command-btn");
const screenTitle = document.getElementById("sap-screen-title");
const activeTCodeDisplay = document.getElementById("active-tcode");
const statusMessage = document.getElementById("sap-status-message");
const statusText = document.getElementById("status-text");
const statusIcon = document.getElementById("status-icon");
const codeDisplay = document.getElementById("code-display");
const codeTipText = document.getElementById("code-tip-text");

// Toolbar Buttons
const btnSave = document.getElementById("tb-save");
const btnBack = document.getElementById("tb-back");
const btnExit = document.getElementById("tb-exit");
const btnCancel = document.getElementById("tb-cancel");
const btnPrint = document.getElementById("tb-print");

// Start App
document.addEventListener("DOMContentLoaded", () => {
  setupEventListeners();
  executeTCode("VA01"); // Start at VA01 Create Order
  setupCodeTabs();
  calculateTotalsListener();
});

// Setup Code Tabs & Highlight engine
function setupCodeTabs() {
  const tabs = document.querySelectorAll(".code-tab-btn");
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      tabs.forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      const snippetKey = tab.getAttribute("data-snippet");
      loadAndHighlightCode(snippetKey);
    });
  });
}

// Custom simple ABAP Syntax Highlighter
function loadAndHighlightCode(snippetKey) {
  let code = ABAP_CODE_SNIPPETS[snippetKey] || "";
  
  // Clean HTML characters first
  code = code.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  // Keywords
  const keywords = [
    "PROGRAM", "MODULE", "ENDMODULE", "DATA", "TYPES", "TYPE", "BEGIN OF", "END OF", 
    "CASE", "WHEN", "ENDCASE", "IF", "INITIAL", "IS", "OR", "ELSE", "ELSEIF", "ENDIF", 
    "INSERT", "FROM", "COMMIT WORK", "ROLLBACK WORK", "SELECT", "SINGLE", "INTO", "TABLE", 
    "WHERE", "AND", "REPORT", "PARAMETERS", "START-OF-SELECTION", "END-OF-SELECTION", 
    "TRY", "CATCH", "ENDTRY", "CALL FUNCTION", "EXPORTING", "IMPORTING", "CHANGING", 
    "EXCEPTIONS", "OTHERS", "OBLIGATORY", "IN", "TEXT", "RETURNING", "VALUE", "REF TO",
    "IMPORTING", "CHANGING", "EXPORTING", "TABLES", "INTO TABLE", "SELECT SINGLE"
  ];
  
  // Sort by length descending to match longer keywords first
  keywords.sort((a, b) => b.length - a.length);

  // Split code into lines for comment parsing
  const lines = code.split("\n");
  const processedLines = lines.map(line => {
    // 1. Check if line starts with * (ABAP full-line comment)
    if (line.trim().startsWith("*") || line.trim().startsWith("&#42;")) {
      return `<span class="abap-comment">${line}</span>`;
    }

    // 2. Check inline comments starting with "
    let commentIdx = line.indexOf('"');
    let codePart = line;
    let commentPart = "";
    if (commentIdx !== -1) {
      codePart = line.substring(0, commentIdx);
      commentPart = `<span class="abap-comment">${line.substring(commentIdx)}</span>`;
    }

    // 3. Highlight strings inside codePart
    codePart = codePart.replace(/('[^']*')/g, '<span class="abap-string">$1</span>');

    // 4. Highlight keywords in codePart
    keywords.forEach(keyword => {
      const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
      codePart = codePart.replace(regex, match => `<span class="abap-keyword">${match.toUpperCase()}</span>`);
    });

    // 5. Highlight Types/Classes
    const types = ["CHAR", "INT", "INTG", "DATS", "DEC", "CLNT", "zsales_order", "ty_report", "cl_salv_table", "cl_salv_functions_list", "cl_salv_columns_table", "cl_salv_column_table", "cx_salv_msg"];
    types.forEach(type => {
      const regex = new RegExp(`\\b${type}\\b`, 'gi');
      codePart = codePart.replace(regex, match => `<span class="abap-type">${match}</span>`);
    });

    // 6. Highlight Numbers
    codePart = codePart.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="abap-number">$1</span>');

    return codePart + commentPart;
  });

  codeDisplay.innerHTML = processedLines.join("\n");
  codeTipText.textContent = INTERVIEW_TIPS[snippetKey];
}

// Router for Command Field
function executeTCode(tcode) {
  let cleanTcode = tcode.trim().toUpperCase();
  
  // Standard SAP navigation prefix /n
  if (cleanTcode.startsWith("/N")) {
    cleanTcode = cleanTcode.replace("/N", "").trim();
    if (cleanTcode === "") {
      cleanTcode = "HOME";
    }
  }

  // Fallback / validation
  if (!SCREENS[cleanTcode] && cleanTcode !== "HOME") {
    showStatus(`Transaction ${tcode} does not exist.`, "error");
    return;
  }

  if (cleanTcode === "") cleanTcode = "HOME";

  // Hide all screens
  Object.values(SCREENS).forEach(screen => {
    document.getElementById(screen.id).classList.add("hidden");
  });

  // Show active screen
  const screenInfo = SCREENS[cleanTcode];
  document.getElementById(screenInfo.id).classList.remove("hidden");
  
  // Update header and displays
  currentTCode = cleanTcode;
  screenTitle.textContent = screenInfo.title;
  activeTCodeDisplay.textContent = currentTCode === "HOME" ? "EASY" : currentTCode;
  commandInput.value = currentTCode === "HOME" ? "" : `/n${currentTCode}`;
  
  // Set matching ABAP code tab active
  const codeSnippetKey = screenInfo.code;
  const tabBtn = document.querySelector(`.code-tab-btn[data-snippet="${codeSnippetKey}"]`);
  if (tabBtn) {
    document.querySelectorAll(".code-tab-btn").forEach(t => t.classList.remove("active"));
    tabBtn.classList.add("active");
  }
  loadAndHighlightCode(codeSnippetKey);

  // Screen specific initializers
  if (currentTCode === "SE16N") {
    renderALVGrid();
  } else if (currentTCode === "ZSMART_INVOICE") {
    populateInvoiceDropdown();
    generateInvoicePreview();
  }

  showStatus(`T-Code: ${currentTCode} loaded successfully.`, "success");
}

// Helper to show messages in Status Bar
function showStatus(message, type = "info") {
  statusText.textContent = message;
  statusIcon.className = "status-icon " + type;
  
  if (type === "success") {
    statusIcon.innerHTML = '<i class="fa-solid fa-circle-check"></i>';
    statusMessage.style.color = "#16a34a";
  } else if (type === "error") {
    statusIcon.innerHTML = '<i class="fa-solid fa-circle-xmark"></i>';
    statusMessage.style.color = "#dc2626";
  } else {
    statusIcon.innerHTML = '<i class="fa-solid fa-circle-info"></i>';
    statusMessage.style.color = "#2563eb";
  }
}

// Event Listeners setup
function setupEventListeners() {
  // Command Field
  commandBtn.addEventListener("click", () => executeTCode(commandInput.value));
  commandInput.addEventListener("keypress", (e) => {
    if (e.key === 'Enter') {
      executeTCode(commandInput.value);
    }
  });

  // Standard Toolbar Navigation
  btnBack.addEventListener("click", () => executeTCode("/n"));
  btnCancel.addEventListener("click", () => executeTCode("/n"));
  btnExit.addEventListener("click", () => executeTCode("/n"));

  // Save Toolbar button mapping to VA01 Save
  btnSave.addEventListener("click", () => {
    if (currentTCode === "VA01") {
      saveSalesOrder();
    } else {
      showStatus("Save option is only active in ZVA01 transaction.", "info");
    }
  });

  // Print Toolbar button mapping to Print Invoice
  btnPrint.addEventListener("click", () => {
    if (currentTCode === "ZSMART_INVOICE") {
      window.print();
    } else {
      showStatus("Switch to ZSMART_INVOICE to print forms.", "info");
    }
  });

  // VA01 Screen Buttons
  document.getElementById("btn-save-order").addEventListener("click", saveSalesOrder);
  document.getElementById("btn-clear-fields").addEventListener("click", clearOrderForm);

  // ALV Screen Buttons
  document.getElementById("alv-search-input").addEventListener("input", filterALVGrid);
  document.getElementById("alv-sort-asc").addEventListener("click", () => sortALV(true));
  document.getElementById("alv-sort-desc").addEventListener("click", () => sortALV(false));
  document.getElementById("alv-export").addEventListener("click", exportALVToExcel);

  // Smart Form Screen Buttons
  document.getElementById("sf-btn-generate").addEventListener("click", generateInvoicePreview);
  document.getElementById("sf-order-select").addEventListener("change", generateInvoicePreview);
}

// Automatic Totals Calculator for Form
function calculateTotalsListener() {
  const qtyInput = document.getElementById("quantity");
  const priceInput = document.getElementById("price");
  const totalDisplay = document.getElementById("total-amount");

  const calc = () => {
    const qty = parseInt(qtyInput.value) || 0;
    const price = parseFloat(priceInput.value) || 0.00;
    const total = qty * price;
    totalDisplay.value = total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " INR";
  };

  qtyInput.addEventListener("input", calc);
  priceInput.addEventListener("input", calc);
}

// Save Sales Order logic (VA01 / Screen 100 dialog)
function saveSalesOrder() {
  const orderIdInput = document.getElementById("order-id");
  const custNameInput = document.getElementById("cust-name");
  const prodNameInput = document.getElementById("prod-name");
  const quantityInput = document.getElementById("quantity");
  const priceInput = document.getElementById("price");

  const orderId = orderIdInput.value.trim().toUpperCase();
  const custName = custNameInput.value.trim();
  const prodName = prodNameInput.value.trim() || "Standard Spares Package";
  const quantity = parseInt(quantityInput.value) || 1;
  const price = parseFloat(priceInput.value) || 0.00;

  // Validation
  if (!orderId) {
    showStatus("Validation Error: Order ID is required.", "error");
    orderIdInput.focus();
    return;
  }
  
  if (!orderId.startsWith("SO")) {
    showStatus("Validation Error: Order ID must start with 'SO'.", "error");
    orderIdInput.focus();
    return;
  }

  if (!custName) {
    showStatus("Validation Error: Customer Name is required.", "error");
    custNameInput.focus();
    return;
  }

  // Duplicate Check
  const exists = salesOrders.some(order => order.order_id === orderId);
  if (exists) {
    showStatus(`Database Error: Order ID '${orderId}' already exists in table ZSALES_ORDER.`, "error");
    orderIdInput.focus();
    return;
  }

  // Insert Record
  const newOrder = {
    order_id: orderId,
    cust_name: custName,
    prod_name: prodName,
    quantity: quantity,
    price: price,
    total_amount: quantity * price,
    order_date: new Date().toISOString().split('T')[0]
  };

  salesOrders.push(newOrder);
  localStorage.setItem('abap_sales_orders', JSON.stringify(salesOrders));

  showStatus(`Success: Sales Order ${orderId} saved into ZSALES_ORDER successfully.`, "success");
  clearOrderForm();
}

// Clear order screen inputs
function clearOrderForm() {
  document.getElementById("order-id").value = "";
  document.getElementById("cust-name").value = "";
  document.getElementById("prod-name").value = "";
  document.getElementById("quantity").value = "1";
  document.getElementById("price").value = "0.00";
  document.getElementById("total-amount").value = "0.00 INR";
  showStatus("VA01 Screen Cleared.", "info");
}

// Render ALV Grid display (SE16N)
function renderALVGrid(data = salesOrders) {
  const container = document.getElementById("alv-data-rows");
  container.innerHTML = "";

  if (data.length === 0) {
    container.innerHTML = '<tr><td colspan="8" style="text-align:center;color:#64748b;">No matching records found.</td></tr>';
    return;
  }

  data.forEach(order => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td class="bold">${order.order_id}</td>
      <td>${order.cust_name}</td>
      <td>${order.prod_name}</td>
      <td style="text-align:right;">${order.quantity}</td>
      <td style="text-align:right;">${order.price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
      <td style="text-align:right;font-weight:600;color:var(--sap-btn-bg);">${order.total_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
      <td>${order.order_date}</td>
      <td>
        <button class="sap-btn" onclick="routeToInvoice('${order.order_id}')" style="padding: 2px 8px; font-size: 0.75rem;">
          <i class="fa-solid fa-print"></i> Print
        </button>
      </td>
    `;
    container.appendChild(row);
  });
}

// Quick Route from ALV directly to Smart Form
window.routeToInvoice = function(orderId) {
  executeTCode("ZSMART_INVOICE");
  const selector = document.getElementById("sf-order-select");
  selector.value = orderId;
  generateInvoicePreview();
};

// Filter ALV Table (Search Bar)
function filterALVGrid() {
  const query = document.getElementById("alv-search-input").value.toLowerCase();
  const filtered = salesOrders.filter(order => 
    order.order_id.toLowerCase().includes(query) ||
    order.cust_name.toLowerCase().includes(query) ||
    order.prod_name.toLowerCase().includes(query)
  );
  renderALVGrid(filtered);
}

// Sort ALV Table by ID
function sortALV(ascending = true) {
  const sorted = [...salesOrders].sort((a, b) => {
    return ascending 
      ? a.order_id.localeCompare(b.order_id)
      : b.order_id.localeCompare(a.order_id);
  });
  renderALVGrid(sorted);
  showStatus(`ALV Grid sorted ${ascending ? 'ascending' : 'descending'}.`, "info");
}

// Simulate Excel download
function exportALVToExcel() {
  let csvContent = "data:text/csv;charset=utf-8,";
  csvContent += "Order ID,Customer Name,Product Name,Quantity,Unit Price,Total Amount,Order Date\n";
  
  salesOrders.forEach(o => {
    csvContent += `"${o.order_id}","${o.cust_name}","${o.prod_name}",${o.quantity},${o.price},${o.total_amount},"${o.order_date}"\n`;
  });

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", "ZSALES_ORDER_ALV_Export.csv");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  showStatus("ALV Grid data exported successfully to ZSALES_ORDER_ALV_Export.csv.", "success");
}

// Smart Forms Dropdown Populator
function populateInvoiceDropdown() {
  const selector = document.getElementById("sf-order-select");
  selector.innerHTML = "";
  
  salesOrders.forEach(order => {
    const opt = document.createElement("option");
    opt.value = order.order_id;
    opt.textContent = `${order.order_id} - ${order.cust_name}`;
    selector.appendChild(opt);
  });
}

// Smart Forms Preview renderer
function generateInvoicePreview() {
  const selector = document.getElementById("sf-order-select");
  const orderId = selector.value;
  if (!orderId) {
    showStatus("No orders available to print.", "error");
    return;
  }

  const order = salesOrders.find(o => o.order_id === orderId);
  if (!order) return;

  // Format Dates
  const orderDate = new Date(order.order_date);
  const formattedOrderDate = orderDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const sysDateStr = new Date().toISOString().split('T')[0];

  // Calculations
  const subtotal = order.total_amount;
  const tax = subtotal * 0.18;
  const grandtotal = subtotal + tax;

  // Set DOM Fields
  document.getElementById("inv-cust-name").textContent = order.cust_name;
  document.getElementById("inv-order-id").textContent = order.order_id;
  document.getElementById("inv-date").textContent = formattedOrderDate;
  document.getElementById("inv-sys-date").textContent = sysDateStr;
  document.getElementById("inv-prod-name").textContent = order.prod_name;
  document.getElementById("inv-qty").textContent = order.quantity;
  
  document.getElementById("inv-price").textContent = order.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " INR";
  document.getElementById("inv-total").textContent = subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " INR";
  
  document.getElementById("inv-subtotal").textContent = subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " INR";
  document.getElementById("inv-tax").textContent = tax.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " INR";
  document.getElementById("inv-grandtotal").textContent = grandtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " INR";

  showStatus(`Smart Form invoice preview generated for order: ${orderId}.`, "success");
}
