const categories = [
  { name: "Fruits & Vegetables", emoji: "🥦", color: "#edf7df" },
  { name: "Dairy & Eggs", emoji: "🥛", color: "#eef3fb" },
  { name: "Staples", emoji: "🌾", color: "#f8efdb" },
  { name: "Snacks", emoji: "🍿", color: "#fff0dd" },
  { name: "Beverages", emoji: "🥤", color: "#e8f5f6" },
  { name: "Bakery", emoji: "🥐", color: "#fff0e5" },
  { name: "Frozen", emoji: "🍨", color: "#eaf2ff" },
  { name: "Household", emoji: "🧴", color: "#f1edf8" },
  { name: "Health & Nutrition", emoji: "💊", color: "#e8f7eb" },
  { name: "Baby Care", emoji: "🧸", color: "#fff2ef" },
  { name: "Pet Care", emoji: "🐾", color: "#f7efd9" },
  { name: "Personal Care", emoji: "🧼", color: "#e9f3ef" }
];

const products = [
  { id:1, name:"Farm Fresh Alphonso Mango", category:"Fruits & Vegetables", size:"1 piece", price:99, mrp:149, discount:34, emoji:"🥭", stock:18 },
  { id:2, name:"Premium Cavendish Bananas", category:"Fruits & Vegetables", size:"500 g", price:44, mrp:55, discount:20, emoji:"🍌", stock:31 },
  { id:3, name:"Country Fresh Cow Milk", category:"Dairy & Eggs", size:"1 L pouch", price:68, mrp:72, discount:6, emoji:"🥛", stock:25 },
  { id:4, name:"Farm Eggs - 6 pieces", category:"Dairy & Eggs", size:"6 pcs", price:62, mrp:75, discount:17, emoji:"🥚", stock:20 },
  { id:5, name:"Classic Basmati Rice", category:"Staples", size:"1 kg", price:145, mrp:180, discount:19, emoji:"🍚", stock:16 },
  { id:6, name:"Aashirvaad Whole Wheat Atta", category:"Staples", size:"5 kg", price:255, mrp:285, discount:11, emoji:"🌾", stock:12 },
  { id:7, name:"Masala Flavour Potato Chips", category:"Snacks", size:"52 g", price:49, mrp:60, discount:18, emoji:"🥔", stock:40 },
  { id:8, name:"Dark Chocolate Cookies", category:"Snacks", size:"150 g", price:79, mrp:99, discount:20, emoji:"🍪", stock:24 },
  { id:9, name:"Cold Pressed Orange Juice", category:"Beverages", size:"1 L", price:119, mrp:150, discount:21, emoji:"🧃", stock:14 },
  { id:10, name:"Sparkling Lime Drink", category:"Beverages", size:"300 ml", price:35, mrp:40, discount:13, emoji:"🥤", stock:35 },
  { id:11, name:"Buttery Croissant Pack", category:"Bakery", size:"2 pcs", price:89, mrp:110, discount:19, emoji:"🥐", stock:10 },
  { id:12, name:"Wholegrain Sourdough Bread", category:"Bakery", size:"400 g", price:84, mrp:95, discount:12, emoji:"🍞", stock:9 },
  { id:13, name:"Vanilla Ice Cream Tub", category:"Frozen", size:"700 ml", price:245, mrp:310, discount:21, emoji:"🍨", stock:8 },
  { id:14, name:"Mixed Fruit Yogurt", category:"Frozen", size:"4 x 100 g", price:160, mrp:180, discount:11, emoji:"🍓", stock:13 },
  { id:15, name:"Fresh Lime Dish Wash", category:"Household", size:"750 ml", price:99, mrp:125, discount:21, emoji:"🧴", stock:22 },
  { id:16, name:"Plant-Based Floor Cleaner", category:"Household", size:"1 L", price:179, mrp:220, discount:19, emoji:"🧹", stock:15 },
  { id:17, name:"High Protein Peanut Butter", category:"Health & Nutrition", size:"350 g", price:299, mrp:349, discount:14, emoji:"🥜", stock:11, tags:["high-protein","vegan"] },
  { id:18, name:"Sugar-Free Almond Cookies", category:"Health & Nutrition", size:"200 g", price:189, mrp:220, discount:14, emoji:"🍘", stock:17, tags:["sugar-free","diabetic-friendly"] },
  { id:19, name:"Organic Chia Seeds", category:"Health & Nutrition", size:"250 g", price:249, mrp:299, discount:17, emoji:"🌱", stock:19, tags:["organic","gluten-free"] },
  { id:20, name:"Kids Soft Fruit Puffs", category:"Baby Care", size:"100 g", price:129, mrp:160, discount:19, emoji:"🧸", stock:12 }
];

let cart = {};
let activeCategory = null;
let couponApplied = false;
let customerAccount = null;
let checkoutPendingForAccount = false;

const categoryGrid = document.getElementById("categoryGrid");
const productGrid = document.getElementById("productGrid");

function renderCategories() {
  categoryGrid.innerHTML = categories.map(category => `
    <button class="category-card" data-category="${category.name}">
      <div class="category-image" style="background:${category.color}">${category.emoji}</div>
      <span>${category.name}</span>
    </button>
  `).join("");
}

function getVisibleProducts() {
  const query = document.getElementById("searchInput").value.trim().toLowerCase();
  let visible = products.filter(product => {
    const matchesCategory = !activeCategory || product.category === activeCategory;
    const searchable = `${product.name} ${product.category} ${(product.tags || []).join(" ")}`.toLowerCase();
    return matchesCategory && (!query || searchable.includes(query));
  });
  const sort = document.getElementById("sortSelect").value;
  if (sort === "price-low") visible.sort((a,b) => a.price-b.price);
  if (sort === "price-high") visible.sort((a,b) => b.price-a.price);
  if (sort === "discount") visible.sort((a,b) => b.discount-a.discount);
  return visible;
}

function renderProducts() {
  const visible = getVisibleProducts();
  document.getElementById("productsTitle").textContent = activeCategory || (document.getElementById("searchInput").value ? "Search results" : "Bestsellers");
  document.getElementById("productsSubtitle").textContent = `${visible.length} popular picks near you`;
  const filters = document.getElementById("activeFilters");
  filters.innerHTML = activeCategory ? `<button class="filter-chip" id="clearCategory">× ${activeCategory}</button>` : "";

  productGrid.innerHTML = visible.map(product => `
    <article class="product-card">
      <div class="product-image"><span class="discount-tag">${product.discount}% OFF</span>${product.emoji}</div>
      <h3>${product.name}</h3>
      <p class="product-meta">${product.size}</p>
      <div class="product-bottom">
        <div class="price-wrap"><strong>₹${product.price}</strong><del>₹${product.mrp}</del></div>
        ${cart[product.id] ? `
          <div class="quantity-control">
            <button data-action="decrease" data-id="${product.id}" aria-label="Decrease ${product.name}">−</button>
            <span>${cart[product.id]}</span>
            <button data-action="increase" data-id="${product.id}" aria-label="Increase ${product.name}">+</button>
          </div>` : `<button class="add-button" data-action="add" data-id="${product.id}">ADD</button>`}
      </div>
    </article>
  `).join("") || `<div style="grid-column:1/-1;padding:40px;text-align:center;color:#687078"><h3>No matches found</h3><p>Try another search or category.</p></div>`;

  document.getElementById("clearCategory")?.addEventListener("click", () => {
    activeCategory = null;
    renderProducts();
  });
}

function cartCount() {
  return Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
}

function cartTotals() {
  let subtotal = 0;
  Object.entries(cart).forEach(([id, quantity]) => {
    const product = products.find(item => item.id === Number(id));
    if (product) subtotal += product.price * quantity;
  });
  const discount = couponApplied ? Math.min(100, Math.round(subtotal * 0.1)) : 0;
  const delivery = subtotal > 0 && subtotal < 199 ? 25 : 0;
  const handling = subtotal > 0 ? 4 : 0;
  return { subtotal, discount, delivery, handling, total: subtotal - discount + delivery + handling };
}

function renderCart() {
  const entries = Object.entries(cart);
  const count = cartCount();
  document.getElementById("cartCount").textContent = count;
  document.getElementById("cartSubtitle").textContent = `${count} item${count === 1 ? "" : "s"}`;
  document.getElementById("cartEmpty").style.display = entries.length ? "none" : "block";
  document.getElementById("couponCard").style.display = entries.length ? "flex" : "none";

  document.getElementById("cartItems").innerHTML = entries.map(([id, quantity]) => {
    const product = products.find(item => item.id === Number(id));
    return `
      <div class="cart-item">
        <div class="cart-item-thumb">${product.emoji}</div>
        <div class="cart-item-info"><strong>${product.name}</strong><small>${product.size}</small><b>₹${product.price}</b></div>
        <div class="quantity-control">
          <button data-cart-action="decrease" data-id="${product.id}">−</button>
          <span>${quantity}</span>
          <button data-cart-action="increase" data-id="${product.id}">+</button>
        </div>
      </div>`;
  }).join("");

  const totals = cartTotals();
  document.getElementById("bill").innerHTML = entries.length ? `
    <div class="bill-row"><span>Item total</span><b>₹${totals.subtotal}</b></div>
    ${totals.discount ? `<div class="bill-row"><span>Coupon discount</span><b style="color:#0c831f">−₹${totals.discount}</b></div>` : ""}
    <div class="bill-row"><span>Delivery fee</span><b>${totals.delivery ? "₹"+totals.delivery : "FREE"}</b></div>
    <div class="bill-row"><span>Handling charge</span><b>₹${totals.handling}</b></div>
    <div class="bill-row total"><span>Grand total</span><b>₹${totals.total}</b></div>` : "";
  document.getElementById("checkoutTotal").textContent = `₹${totals.total}`;
  document.getElementById("checkoutButton").disabled = !entries.length;
  document.getElementById("couponStatus").textContent = couponApplied ? "Coupon QUICK10 applied" : "Get up to ₹100 off";
}

function changeQuantity(id, delta) {
  cart[id] = (cart[id] || 0) + delta;
  if (cart[id] <= 0) delete cart[id];
  renderProducts();
  renderCart();
}

function openCart() {
  document.getElementById("cartDrawer").classList.add("open");
  document.getElementById("overlay").classList.add("visible");
}

function closePanels() {
  document.getElementById("cartDrawer").classList.remove("open");
  document.getElementById("assistantPanel").classList.remove("open");
  document.querySelectorAll(".modal").forEach(modal => modal.classList.remove("open"));
  document.getElementById("overlay").classList.remove("visible");
  checkoutPendingForAccount = false;
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("visible"), 2200);
}

let detailAction = null;

function openDetailPopup({ emoji, kicker, title, description, meta = [], actionLabel = "Explore section", onAction = null }) {
  document.getElementById("detailEmoji").textContent = emoji;
  document.getElementById("detailKicker").textContent = kicker;
  document.getElementById("detailTitle").textContent = title;
  document.getElementById("detailDescription").textContent = description;
  document.getElementById("detailMeta").innerHTML = meta.map(item => `<span>${item}</span>`).join("");
  document.getElementById("detailAction").textContent = actionLabel;
  detailAction = onAction;
  document.getElementById("detailModal").classList.add("open");
  document.getElementById("overlay").classList.add("visible");
}

document.getElementById("closeDetailModal").addEventListener("click", closePanels);
document.getElementById("detailAction").addEventListener("click", () => {
  closePanels();
  if (detailAction) detailAction();
  detailAction = null;
});

const storyQuotes = [
  "Fresh food, faster smiles—your day starts brighter here.",
  "Small cart, big joy: every order is a little celebration.",
  "Healthy choices feel easy when happiness is delivered in minutes."
];
let storyIndex = 0;
const storyOverlay = document.getElementById("storyOverlay");
const storyQuote = document.getElementById("storyQuote");
function showStoryQuote() {
  storyQuote.textContent = storyQuotes[storyIndex % storyQuotes.length];
  storyIndex++;
}
showStoryQuote();
setInterval(showStoryQuote, 3500);
document.getElementById("storyContinue")?.addEventListener("click", () => storyOverlay.remove());
renderProducts();
renderCart();

categoryGrid.addEventListener("click", event => {
  const card = event.target.closest(".category-card");
  if (!card) return;
  const categoryName = card.dataset.category;
  const category = categories.find(item => item.name === categoryName);
  const count = products.filter(product => product.category === categoryName).length;
  openDetailPopup({
    emoji: category?.emoji || "🛍️",
    kicker: "Shop by category",
    title: categoryName,
    description: `Browse ${count} fresh ${categoryName.toLowerCase()} pick${count === 1 ? "" : "s"} selected for fast local delivery.`,
    meta: [`${count} products`, "Delivered in 8 min"],
    actionLabel: `View ${categoryName}`,
    onAction: () => {
      activeCategory = categoryName;
      renderProducts();
      document.getElementById("productsSection").scrollIntoView({ behavior:"smooth", block:"start" });
    }
  });
});

productGrid.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (button) {
    const id = Number(button.dataset.id);
    if (button.dataset.action === "add") changeQuantity(id, 1);
    if (button.dataset.action === "increase") changeQuantity(id, 1);
    if (button.dataset.action === "decrease") changeQuantity(id, -1);
    return;
  }

  const card = event.target.closest(".product-card");
  if (!card) return;
  const product = products.find(item => {
    const cardTitle = card.querySelector("h3")?.textContent;
    return item.name === cardTitle;
  });
  if (!product) return;
  openDetailPopup({
    emoji: product.emoji,
    kicker: product.category,
    title: product.name,
    description: `${product.size} · Fresh, quality checked and ready for 8-minute delivery.`,
    meta: [`₹${product.price}`, `${product.discount}% OFF`, `${product.stock} in stock`],
    actionLabel: cart[product.id] ? "Update cart" : "Add to cart",
    onAction: () => changeQuantity(product.id, 1)
  });
});

document.getElementById("cartItems").addEventListener("click", event => {
  const button = event.target.closest("[data-cart-action]");
  if (!button) return;
  changeQuantity(Number(button.dataset.id), button.dataset.cartAction === "increase" ? 1 : -1);
});

document.getElementById("searchInput").addEventListener("input", () => {
  activeCategory = null;
  renderProducts();
});
document.getElementById("sortSelect").addEventListener("change", renderProducts);
document.getElementById("cartButton").addEventListener("click", openCart);
document.getElementById("closeCart").addEventListener("click", closePanels);
document.getElementById("overlay").addEventListener("click", closePanels);

document.querySelectorAll(".offer-card, .wellness-card").forEach(card => {
  card.addEventListener("click", () => {
    const categoryName = card.dataset.category;
    const category = categories.find(item => item.name === categoryName);
    const count = products.filter(product => product.category === categoryName).length;
    openDetailPopup({
      emoji: category?.emoji || "🌿",
      kicker: card.classList.contains("wellness-card") ? "Health corner" : "Today's offer",
      title: categoryName,
      description: card.classList.contains("wellness-card")
        ? "Explore thoughtfully selected wellness essentials, including organic, sugar-free and protein-rich choices."
        : `Discover fresh ${categoryName.toLowerCase()} selections and current seasonal savings.`,
      meta: [`${count} products`, "Special picks", "Fast delivery"],
      actionLabel: "View selection",
      onAction: () => {
        activeCategory = categoryName;
        renderProducts();
        document.getElementById("productsSection").scrollIntoView({ behavior:"smooth" });
      }
    });
  });
});

document.getElementById("brandButton").addEventListener("click", () => window.scrollTo({ top:0, behavior:"smooth" }));
document.getElementById("heroShop").addEventListener("click", () => {
  openDetailPopup({
    emoji: "🛒",
    kicker: "Freshness, delivered",
    title: "Groceries in 8 minutes",
    description: "Shop everyday essentials and fresh picks, delivered quickly to your doorstep.",
    meta: ["8-minute delivery", "Fresh picks", "Great prices"],
    actionLabel: "Shop all groceries",
    onAction: () => {
      activeCategory = null;
      document.getElementById("searchInput").value = "";
      renderProducts();
      document.getElementById("productsSection").scrollIntoView({ behavior:"smooth" });
    }
  });
});
document.getElementById("viewAllCategories").addEventListener("click", () => {
  openDetailPopup({
    emoji: "🗂️",
    kicker: "All departments",
    title: "Explore every category",
    description: "Choose from groceries, household essentials, health, baby care and more.",
    meta: [`${categories.length} categories`, "One-stop shopping"],
    actionLabel: "Browse categories",
    onAction: () => {
      activeCategory = null;
      document.getElementById("searchInput").value = "";
      renderProducts();
      document.getElementById("categoryGrid").scrollIntoView({ behavior:"smooth" });
    }
  });
});

document.getElementById("applyCoupon").addEventListener("click", () => {
  if (!couponApplied) {
    couponApplied = true;
    renderCart();
    showToast("Coupon QUICK10 applied");
  } else {
    showToast("Coupon already applied");
  }
});

function openCheckout() {
  const entries = Object.entries(cart);
  if (!entries.length) return;

  const totals = cartTotals();
  document.getElementById("checkoutItemCount").textContent =
    `${cartCount()} item${cartCount() === 1 ? "" : "s"}`;
  const summaryLines = entries.map(([id, quantity]) => {
    const product = products.find(item => item.id === Number(id));
    if (!product) return "";
    return `<div class="checkout-summary-item"><span>${product.name} × ${quantity}</span><strong>₹${product.price * quantity}</strong></div>`;
  });
  if (totals.discount) {
    summaryLines.push(`<div class="checkout-summary-item"><span>Coupon discount</span><strong>−₹${totals.discount}</strong></div>`);
  }
  summaryLines.push(`<div class="checkout-summary-item"><span>Delivery</span><strong>${totals.delivery ? `₹${totals.delivery}` : "FREE"}</strong></div>`);
  summaryLines.push(`<div class="checkout-summary-item"><span>Handling</span><strong>₹${totals.handling}</strong></div>`);
  document.getElementById("checkoutSummaryItems").innerHTML = summaryLines.join("");
  document.getElementById("checkoutFormTotal").textContent = `₹${totals.total}`;
  document.getElementById("placeOrderButton").textContent = "Select a payment method";
  document.querySelectorAll('input[name="payment"]').forEach(input => { input.checked = false; });
  document.getElementById("checkoutForm").hidden = false;
  document.getElementById("checkoutConfirmation").hidden = true;
  document.getElementById("deliveryName").value = customerAccount.name;
  document.getElementById("deliveryPhone").value = customerAccount.phone;
  closePanels();
  document.getElementById("checkoutModal").classList.add("open");
  document.getElementById("overlay").classList.add("visible");
}

document.getElementById("checkoutButton").addEventListener("click", () => {
  if (!cartCount()) return;
  if (!customerAccount) {
    checkoutPendingForAccount = true;
    document.getElementById("authTitle").textContent = "Create an account to pay";
    document.getElementById("authDescription").textContent = "Your account is required before continuing to secure checkout.";
    document.getElementById("accountNameInput").value = "";
    document.getElementById("phoneInput").value = "";
    document.getElementById("sendOtpButton").textContent = "Create account & continue";
    document.getElementById("authModal").classList.add("open");
    document.getElementById("overlay").classList.add("visible");
    return;
  }
  openCheckout();
});

document.querySelectorAll('input[name="payment"]').forEach(input => {
  input.addEventListener("change", () => {
    const total = cartTotals().total;
    document.getElementById("placeOrderButton").textContent = `Pay ₹${total} · Demo`;
  });
});

document.getElementById("checkoutForm").addEventListener("submit", event => {
  event.preventDefault();
  if (!event.currentTarget.reportValidity()) return;
  if (!cartCount()) {
    closePanels();
    showToast("Your cart is empty");
    return;
  }

  const name = document.getElementById("deliveryName").value.trim();
  const phone = document.getElementById("deliveryPhone").value.trim();
  const street = document.getElementById("deliveryStreet").value.trim();
  const area = document.getElementById("deliveryArea").value.trim();
  const pincode = document.getElementById("deliveryPincode").value.trim();
  const landmark = document.getElementById("deliveryLandmark").value.trim();
  const payment = new FormData(event.currentTarget).get("payment");
  const paymentLabels = {
    upi: "Demo UPI payment simulated successfully — no money was charged",
    card: "Demo card payment simulated successfully — no money was charged"
  };
  if (!paymentLabels[payment]) {
    showToast("Choose a payment method to continue");
    return;
  }
  const totals = cartTotals();
  const orderId = `QK${Date.now().toString().slice(-8)}`;

  document.getElementById("confirmationTitle").textContent = `Thanks, ${name}!`;
  document.getElementById("confirmationMessage").textContent =
    `Order ${orderId} is confirmed. Total: ₹${totals.total}. ${paymentLabels[payment] || paymentLabels.cod}.`;
  document.getElementById("confirmationAddress").textContent =
    `${name} · ${phone}\n${street}, ${area}${landmark ? ` · Near ${landmark}` : ""}, ${pincode}`;
  document.getElementById("checkoutForm").hidden = true;
  document.getElementById("checkoutConfirmation").hidden = false;

  cart = {};
  couponApplied = false;
  renderProducts();
  renderCart();
});

document.getElementById("finishOrderButton").addEventListener("click", closePanels);

document.getElementById("loginButton").addEventListener("click", () => {
  checkoutPendingForAccount = false;
  document.getElementById("authTitle").textContent = customerAccount ? "Your account" : "Create your account";
  document.getElementById("authDescription").textContent = customerAccount
    ? "Update your demo account details."
    : "Create an account to save your details for this session.";
  document.getElementById("accountNameInput").value = customerAccount?.name || "";
  document.getElementById("phoneInput").value = customerAccount?.phone || "";
  document.getElementById("sendOtpButton").textContent = customerAccount ? "Save account" : "Create account";
  document.getElementById("authModal").classList.add("open");
  document.getElementById("overlay").classList.add("visible");
});

document.getElementById("accountForm").addEventListener("submit", event => {
  event.preventDefault();
  if (!event.currentTarget.reportValidity()) return;

  const name = document.getElementById("accountNameInput").value.trim();
  const phone = document.getElementById("phoneInput").value.trim();
  if (!name) {
    document.getElementById("accountNameInput").setCustomValidity("Enter your name");
    document.getElementById("accountNameInput").reportValidity();
    return;
  }
  document.getElementById("accountNameInput").setCustomValidity("");

  const isNewAccount = !customerAccount;
  const continueToCheckout = checkoutPendingForAccount;
  customerAccount = { name, phone };
  document.getElementById("loginButton").textContent = "My Account";
  document.getElementById("deliveryName").value = name;
  document.getElementById("deliveryPhone").value = phone;
  closePanels();
  if (continueToCheckout) {
    openCheckout();
    return;
  }
  showToast(isNewAccount ? "Demo account created for this session" : "Account details updated");
});

document.getElementById("closeAccountModal").addEventListener("click", closePanels);
document.querySelectorAll("[data-close-modal]").forEach(button => button.addEventListener("click", closePanels));

document.getElementById("locationButton").addEventListener("click", () => {
  const pincode = prompt("Enter your delivery pincode", "560102");
  if (/^\d{6}$/.test(pincode || "")) {
    document.getElementById("locationText").textContent = `Bengaluru · ${pincode}`;
    showToast("Location updated");
  }
});

const assistantPanel = document.getElementById("assistantPanel");
let assistantDragging = false;
let assistantStartX = 0;
let assistantStartRight = 24;
assistantPanel.addEventListener("pointerdown", event => {
  assistantDragging = true;
  assistantStartX = event.clientX;
  assistantStartRight = parseInt(getComputedStyle(assistantPanel).right, 10) || 24;
  assistantPanel.setPointerCapture(event.pointerId);
  assistantPanel.style.cursor = "grabbing";
});
assistantPanel.addEventListener("pointermove", event => {
  if (!assistantDragging) return;
  const delta = event.clientX - assistantStartX;
  const nextRight = Math.max(8, Math.min(window.innerWidth - 100, assistantStartRight - delta));
  assistantPanel.style.right = `${nextRight}px`;
});
assistantPanel.addEventListener("pointerup", () => {
  assistantDragging = false;
  assistantPanel.style.cursor = "grab";
});
assistantPanel.addEventListener("pointercancel", () => {
  assistantDragging = false;
  assistantPanel.style.cursor = "grab";
});
document.getElementById("assistantButton").addEventListener("click", () => assistantPanel.classList.toggle("open"));
document.getElementById("closeAssistant").addEventListener("click", () => assistantPanel.classList.remove("open"));

function assistantReply(prompt) {
  const text = prompt.toLowerCase();
  if (text.includes("pasta")) return "For a 4-person pasta dinner, add pasta, tomatoes, cheese, mushrooms and olive oil.";
  if (text.includes("biryani")) return "I found a biryani set: basmati rice, onions, potatoes and mixed vegetables.";
  if (text.includes("healthy") || text.includes("snack") || text.includes("sugar")) return "Try our sugar-free cookies, high-protein peanut butter or organic chia seeds.";
  if (text.includes("milk") || text.includes("breakfast")) return "I recommend fresh cow milk, eggs and wholegrain bread.";
  return "I can help with recipes or dietary picks. Try: “ingredients for pasta dinner” or “healthy snacks under ₹200”.";
}

function sendChat(text) {
  const messages = document.getElementById("chatMessages");
  const userMessage = document.createElement("div");
  userMessage.className = "chat-message user";
  userMessage.textContent = text;
  messages.appendChild(userMessage);
  const typing = document.createElement("div");
  typing.className = "chat-message bot";
  typing.textContent = "Thinking...";
  messages.appendChild(typing);
  messages.scrollTop = messages.scrollHeight;
  setTimeout(() => {
    typing.textContent = assistantReply(text);
    messages.scrollTop = messages.scrollHeight;
  }, 450);
}

document.getElementById("chatForm").addEventListener("submit", event => {
  event.preventDefault();
  const input = document.getElementById("chatInput");
  const text = input.value.trim();
  if (!text) return;
  sendChat(text);
  input.value = "";
});

document.querySelectorAll(".suggestion-row button").forEach(button => {
  button.addEventListener("click", () => sendChat(button.dataset.prompt));
});

document.getElementById("voiceButton").addEventListener("click", () => {
  const search = document.getElementById("searchInput");
  search.value = "healthy snacks";
  activeCategory = null;
  renderProducts();
  showToast("Voice search: healthy snacks");
});
