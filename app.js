const WHATSAPP_NUMBER = "559985246300";

    let PRODUCTS = [];
    let CATEGORIES = [];

    function normalizeStoredCart(value) {
      if (!Array.isArray(value)) return [];
      return value.slice(0, 50).flatMap(item => {
        if (!item || typeof item.id !== "string" || !/^[A-Za-z0-9-]{1,64}$/.test(item.id)) return [];
        if (!Number.isSafeInteger(item.qty) || item.qty < 1 || item.qty > 99) return [];
        return [{ id: item.id, name: "", price: 0, qty: item.qty }];
      });
    }

    let cart = [];
    try {
      cart = normalizeStoredCart(JSON.parse(localStorage.getItem("formiguinhas_cart_v5")));
    } catch (e) {
      cart = [];
    }

    let orderType = "Delivery";

    const sidebar = document.getElementById("sidebar");
    const sidebarBackdrop = document.getElementById("sidebarBackdrop");
    const menuToggleBtn = document.getElementById("menuToggleBtn");
    const menuSections = document.getElementById("menuSections");
    const cartDrawer = document.getElementById("cartDrawer");
    const cartOverlay = document.getElementById("cartOverlay");
    const openCartBtn = document.getElementById("openCartBtn");
    const sidebarCartBtn = document.getElementById("sidebarCartBtn");
    const contactOpenCartBtn = document.getElementById("contactOpenCartBtn");
    const closeCartBtn = document.getElementById("closeCartBtn");
    const cartBody = document.getElementById("cartBody");
    const cartCount = document.getElementById("cartCount");
    const cartTotal = document.getElementById("cartTotal");
    const themeToggle = document.getElementById("themeToggle");
    const themeIcon = document.getElementById("themeIcon");
    const toast = document.getElementById("toast");
    const addressGroup = document.getElementById("addressGroup");
    const checkoutBtn = document.getElementById("checkoutBtn");
    const scrollProgress = document.getElementById("scrollProgress");
    const siteHeader = document.getElementById("siteHeader");
    const backToTopBtn = document.getElementById("backToTopBtn");

    function formatBRL(value) {
      return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    }

    // SIDEBAR
    function toggleSidebar() {
      if (window.innerWidth >= 992) {
        document.body.classList.toggle("sidebar-collapsed");
      } else {
        const isOpen = sidebar.classList.toggle("open");
        sidebarBackdrop.classList.toggle("open", isOpen);
      }
    }

    menuToggleBtn.addEventListener("click", toggleSidebar);
    sidebarBackdrop.addEventListener("click", () => {
      sidebar.classList.remove("open");
      sidebarBackdrop.classList.remove("open");
    });

    document.getElementById("sidebarNav").addEventListener("click", event => {
      if (event.target.closest("a.nav-link[href^='#']") && window.innerWidth < 992) {
        sidebar.classList.remove("open");
        sidebarBackdrop.classList.remove("open");
      }
    });

    // SCROLLSPY + PROGRESSO + HEADER
    let allNavLinks = document.querySelectorAll(".nav-link[data-target], .top-nav-link[data-target]");

    function onScroll() {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
      scrollProgress.style.transform = `scaleX(${pct / 100})`;

      siteHeader.classList.toggle("scrolled", scrollTop > 20);
      backToTopBtn.classList.toggle("show", scrollTop > 320);

      let currentId = "sec-inicio";
      const scrollPos = scrollTop + 140;
      document.querySelectorAll("section[id]").forEach(sec => {
        if (sec.offsetTop <= scrollPos) {
          currentId = sec.id;
        }
      });

      allNavLinks.forEach(link => {
        link.classList.toggle("active", link.dataset.target === currentId);
      });
    }

    let scrollFramePending = false;
    function scheduleScrollUpdate() {
      if (scrollFramePending) return;
      scrollFramePending = true;
      requestAnimationFrame(() => {
        onScroll();
        scrollFramePending = false;
      });
    }
    window.addEventListener("scroll", scheduleScrollUpdate, { passive: true });
    window.addEventListener("resize", scheduleScrollUpdate, { passive: true });

    backToTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    // CARDÁPIO E NAVEGAÇÃO VINDOS DO BANCO COMPARTILHADO
    function escapeHtml(value) {
      return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
      }[char]));
    }

    function categorySectionId(category) {
      return `sec-cat-${category.id}`;
    }

    function categoryNavLink(category, sidebarLink = false) {
      const target = categorySectionId(category);
      const cssClass = sidebarLink ? "nav-link" : "top-nav-link";
      const icon = sidebarLink ? `<span class="nav-icon">${escapeHtml(category.icon || "🍴")}</span>` : "";
      return `<a href="#${escapeHtml(target)}" class="${cssClass}" data-target="${escapeHtml(target)}">${icon}${escapeHtml(category.name)}</a>`;
    }

    function renderNavigation() {
      document.getElementById("sidebarCategoryLinks").innerHTML = CATEGORIES.map(category => categoryNavLink(category, true)).join("");
      document.getElementById("topCategoryLinks").innerHTML = CATEGORIES.map(category => categoryNavLink(category)).join("");
      document.getElementById("subnavCategoryLinks").innerHTML = CATEGORIES.map(category => categoryNavLink(category)).join("");
      allNavLinks = document.querySelectorAll(".nav-link[data-target], .top-nav-link[data-target]");
    }

    function createProductCard(item, index) {
      const delay = (index % 4) * 75;
      return `
        <article class="product-card reveal" style="--delay:${delay}ms">
          <div>
            <h4>${escapeHtml(item.name)}</h4>
            <p class="product-desc">${escapeHtml(item.description)}</p>
          </div>
          <div class="product-footer">
            <span class="price">${formatBRL(Number(item.price))}</span>
            <button type="button" class="add-btn" data-product-id="${escapeHtml(item.id)}">+ Adicionar</button>
          </div>
        </article>`;
    }

    function renderMenus() {
      renderNavigation();
      menuSections.innerHTML = CATEGORIES.map(category => {
        const products = PRODUCTS.filter(product => product.categoryId === category.id);
        const cards = products.length
          ? products.map((product, index) => createProductCard(product, index)).join("")
          : `<p class="catalog-message">Ainda não há produtos nesta categoria.</p>`;
        return `
          <section id="${escapeHtml(categorySectionId(category))}" class="dynamic-menu-section">
            <div class="container">
              <div class="section-header reveal">
                <h3>${escapeHtml(category.icon || "🍴")} ${escapeHtml(category.name)}</h3>
                <p>${escapeHtml(category.description || "Confira os produtos disponíveis.")}</p>
              </div>
              <div class="menu-grid">${cards}</div>
            </div>
          </section>`;
      }).join("");
      setupRevealObserver();
      onScroll();
    }

    async function loadPublicMenu() {
      const response = await fetch("/api/menu", { cache: "no-store", credentials: "same-origin" });
      if (!response.ok) throw new Error("Não foi possível carregar o cardápio agora.");
      const menu = await response.json();
      CATEGORIES = Array.isArray(menu.categories) ? menu.categories : [];
      PRODUCTS = Array.isArray(menu.products) ? menu.products : [];
      const currentProducts = new Map(PRODUCTS.map(product => [product.id, product]));
      cart = cart.filter(item => currentProducts.has(item.id)).map(item => {
        const current = currentProducts.get(item.id);
        return { ...item, name: current.name, price: Number(current.price) };
      });
      try { localStorage.setItem("formiguinhas_cart_v5", JSON.stringify(cart)); } catch (e) {}
      renderMenus();
      renderCart();
    }

    menuSections.addEventListener("click", event => {
      const button = event.target.closest("button[data-product-id]");
      if (button) window.addToCart(button.dataset.productId);
    });

    window.addToCart = function(productId) {
      const product = PRODUCTS.find(p => p.id === productId);
      if (!product) return;

      const existing = cart.find(i => i.id === productId);
      if (existing) {
        if (existing.qty >= 99) {
          showToast("O limite deste item no carrinho é 99.");
          return;
        }
        existing.qty += 1;
      } else {
        cart.push({
          id: product.id,
          name: product.name,
          price: product.price,
          qty: 1
        });
      }

      saveCart();
      showToast(`${product.name} adicionado ao carrinho`, "success");

      cartCount.classList.add("bump");
      setTimeout(() => cartCount.classList.remove("bump"), 220);
    };

    window.changeQty = function(productId, delta) {
      const item = cart.find(i => i.id === productId);
      if (!item || ![-1, 1].includes(delta)) return;
      item.qty += delta;
      if (item.qty <= 0) {
        cart = cart.filter(i => i.id !== productId);
      }
      saveCart();
    };

    cartBody.addEventListener("click", event => {
      const button = event.target.closest("button[data-cart-delta]");
      if (!button) return;
      const delta = Number(button.dataset.cartDelta);
      if (![-1, 1].includes(delta)) return;
      window.changeQty(button.dataset.productId, delta);
    });

    function saveCart() {
      try {
        localStorage.setItem("formiguinhas_cart_v5", JSON.stringify(cart));
      } catch (e) {}
      renderCart();
    }

    function renderCart() {
      const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
      const totalPrice = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

      cartCount.textContent = totalItems;
      cartTotal.textContent = formatBRL(totalPrice);

      if (cart.length === 0) {
        cartBody.innerHTML = `<p class="empty-cart">Seu carrinho está vazio.<br />Escolha os itens no cardápio.</p>`;
      } else {
        cartBody.innerHTML = cart.map(item => `
          <div class="cart-item">
            <div class="cart-item-info">
              <h4>${escapeHtml(item.name)}</h4>
              <span>${formatBRL(item.price * item.qty)}</span>
            </div>
            <div class="qty-controls">
              <button type="button" class="qty-btn" data-cart-delta="-1" data-product-id="${escapeHtml(item.id)}" aria-label="Diminuir">−</button>
              <span class="qty-value">${item.qty}</span>
              <button type="button" class="qty-btn" data-cart-delta="1" data-product-id="${escapeHtml(item.id)}" aria-label="Aumentar">+</button>
            </div>
          </div>
        `).join("");
      }

      updateCheckoutLink();
    }

    function buildWhatsAppUrl() {
      const name = document.getElementById("clientName").value.trim();
      const address = document.getElementById("clientAddress").value.trim();
      const payment = document.getElementById("paymentMethod").value;
      const notes = document.getElementById("orderNotes").value.trim();
      const totalPrice = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

      let message = `*Pedido — Formiguinhas Bistrô e Doceria*\n\n`;
      if (name) message += `*Cliente:* ${name}\n`;
      message += `*Modalidade:* ${orderType}\n`;
      if (orderType === "Delivery" && address) {
        message += `*Endereço:* ${address}\n`;
      }
      message += `*Pagamento:* ${payment}\n`;
      if (notes) message += `*Observações:* ${notes}\n`;

      if (cart.length > 0) {
        message += `\n*Itens:*\n`;
        cart.forEach(item => {
          message += `• ${item.qty}x ${item.name} — ${formatBRL(item.price * item.qty)}\n`;
        });
        message += `\n*Total: ${formatBRL(totalPrice)}*`;
      } else {
        message += `\nOlá, gostaria de fazer um pedido.`;
      }

      return `https://api.whatsapp.com/send?phone=${WHATSAPP_NUMBER}&text=${encodeURIComponent(message)}`;
    }

    function updateCheckoutLink() {
      checkoutBtn.href = buildWhatsAppUrl();
    }

    ["clientName", "clientAddress", "paymentMethod", "orderNotes"].forEach(id => {
      document.getElementById(id).addEventListener("input", updateCheckoutLink);
    });

    checkoutBtn.addEventListener("click", (e) => {
      if (cart.length === 0) {
        e.preventDefault();
        showToast("Adicione itens ao carrinho primeiro");
        openCart();
        return;
      }

      const name = document.getElementById("clientName").value.trim();
      const address = document.getElementById("clientAddress").value.trim();

      if (!name) {
        e.preventDefault();
        showToast("Informe seu nome");
        document.getElementById("clientName").focus();
        return;
      }

      if (orderType === "Delivery" && !address) {
        e.preventDefault();
        showToast("Informe o endereço de entrega");
        document.getElementById("clientAddress").focus();
        return;
      }

      checkoutBtn.href = buildWhatsAppUrl();
    });

    function openCart() {
      cartDrawer.classList.add("open");
      cartOverlay.classList.add("open");
    }

    function closeCart() {
      cartDrawer.classList.remove("open");
      cartOverlay.classList.remove("open");
    }

    openCartBtn.addEventListener("click", openCart);
    sidebarCartBtn.addEventListener("click", () => {
      if (window.innerWidth < 992) {
        sidebar.classList.remove("open");
        sidebarBackdrop.classList.remove("open");
      }
      openCart();
    });
    contactOpenCartBtn.addEventListener("click", openCart);
    closeCartBtn.addEventListener("click", closeCart);
    cartOverlay.addEventListener("click", closeCart);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeCart();
        sidebar.classList.remove("open");
        sidebarBackdrop.classList.remove("open");
      }
    });

    document.querySelectorAll(".type-option").forEach(opt => {
      opt.addEventListener("click", () => {
        document.querySelectorAll(".type-option").forEach(o => o.classList.remove("active"));
        opt.classList.add("active");
        orderType = opt.dataset.type;
        addressGroup.style.display = orderType === "Delivery" ? "block" : "none";
        updateCheckoutLink();
      });
    });

    let toastTimeout;
    let toastFrame = 0;
    function showToast(msg, type = "info") {
      toast.textContent = msg;
      toast.dataset.type = type;
      clearTimeout(toastTimeout);
      cancelAnimationFrame(toastFrame);
      toast.classList.remove("show");
      toastFrame = requestAnimationFrame(() => {
        toastFrame = requestAnimationFrame(() => toast.classList.add("show"));
      });
      toastTimeout = setTimeout(() => toast.classList.remove("show"), 2600);
    }


    // PAINEL ADMINISTRATIVO: fluxo curto, senha única e armazenamento compartilhado.
    const adminOverlay = document.getElementById("adminOverlay");
    const adminBody = document.getElementById("adminBody");
    const adminButtons = [document.getElementById("adminToggleBtn"), document.getElementById("sidebarAdminBtn")];
    let adminCategories = [];
    let adminProducts = [];
    let lastAdminTrigger = null;

    async function adminRequest(path, options = {}) {
      const headers = { ...(options.headers || {}) };
      if (options.body !== undefined) headers["Content-Type"] = "application/json";
      const response = await fetch(path, {
        ...options,
        headers,
        credentials: "same-origin",
        cache: "no-store",
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
      });
      let data = {};
      try { data = await response.json(); } catch (e) {}
      if (!response.ok) {
        if (response.status === 401) renderAdminLogin(data.error || "Digite a senha para continuar.");
        throw new Error(data.error || "Não foi possível concluir. Tente novamente.");
      }
      return data;
    }

    function renderAdminLogin(message = "") {
      adminBody.innerHTML = `
        <form class="admin-login" id="adminLoginForm">
          <h4>Acesso do responsável</h4>
          <p class="admin-help">Digite a senha do painel para atualizar o cardápio que todos os clientes veem.</p>
          <label class="admin-field" for="adminPassword">Senha do painel</label>
          <input class="form-control" id="adminPassword" type="password" autocomplete="current-password" maxlength="512" required aria-label="Senha do painel">
          <button type="submit" class="btn btn-primary">Entrar no painel</button>
          <p class="admin-status" id="adminStatus" role="status" aria-live="polite">${escapeHtml(message)}</p>
        </form>`;
      document.getElementById("adminPassword").focus();
    }

    function renderAdminLoading() {
      adminBody.innerHTML = `<p class="catalog-message" role="status">Carregando o painel do cardápio…</p>`;
    }

    function renderAdminPanel(message = "") {
      const categoryOptions = adminCategories.map(category =>
        `<option value="${escapeHtml(category.id)}">${escapeHtml(category.name)}</option>`
      ).join("");
      const chips = adminCategories.map(category => `
        <span class="admin-category-chip">
          ${escapeHtml(category.icon || "🍴")} ${escapeHtml(category.name)}
          ${Number(category.isDefault) ? '<span class="admin-lock">Padrão protegido</span>' : `<button type="button" class="category-del-btn" data-action="delete-category" data-id="${escapeHtml(category.id)}" aria-label="Excluir categoria ${escapeHtml(category.name)}">×</button>`}
        </span>`).join("");
      const rows = adminProducts.map(product => `
        <div class="admin-product-row" data-product-row="${escapeHtml(product.id)}">
          <label class="admin-field">Nome<input class="form-control" data-field="name" maxlength="120" value="${escapeHtml(product.name)}"></label>
          <label class="admin-field">Categoria<select class="form-control" data-field="categoryId">${adminCategories.map(category => `<option value="${escapeHtml(category.id)}" ${category.id === product.categoryId ? "selected" : ""}>${escapeHtml(category.name)}</option>`).join("")}</select></label>
          <label class="admin-field">Preço (R$)<input class="form-control" data-field="price" inputmode="decimal" value="${(Number(product.priceCents) / 100).toFixed(2).replace(".", ",")}"></label>
          <label class="admin-field">Descrição<input class="form-control" data-field="description" maxlength="500" value="${escapeHtml(product.description)}"></label>
          <div class="admin-row-actions">
            <button type="button" class="btn btn-primary" data-action="save-product" data-id="${escapeHtml(product.id)}">Salvar</button>
            <button type="button" class="btn btn-outline" data-action="delete-product" data-id="${escapeHtml(product.id)}">Excluir</button>
          </div>
        </div>`).join("");

      adminBody.innerHTML = `
        <p class="admin-help">As alterações são salvas para todos os visitantes do site.</p>
        <p class="admin-status" id="adminStatus" role="status" aria-live="polite">${escapeHtml(message)}</p>
        <section class="admin-box" aria-labelledby="adminCategoriesTitle">
          <h4 id="adminCategoriesTitle">Categorias</h4>
          <div class="admin-category-list">${chips || '<span class="admin-help">Nenhuma categoria cadastrada.</span>'}</div>
          <form id="adminCategoryForm" class="admin-form-grid">
            <label class="admin-field">Nome da nova categoria<input class="form-control" name="name" maxlength="100" placeholder="Ex.: Combos" required></label>
            <div style="align-self:end"><button type="submit" class="btn btn-primary">+ Adicionar categoria</button></div>
          </form>
        </section>
        <section class="admin-box" aria-labelledby="adminNewProductTitle">
          <h4 id="adminNewProductTitle">Adicionar produto</h4>
          <form id="adminProductForm" class="admin-form-grid">
            <label class="admin-field">Categoria<select class="form-control" name="categoryId" required>${categoryOptions}</select></label>
            <label class="admin-field">Nome<input class="form-control" name="name" maxlength="120" placeholder="Nome do produto" required></label>
            <label class="admin-field">Preço (R$)<input class="form-control" name="price" inputmode="decimal" placeholder="12,50" required></label>
            <label class="admin-field">Descrição<input class="form-control" name="description" maxlength="500" placeholder="Descrição breve"></label>
            <div class="admin-field full"><button type="submit" class="btn btn-primary">+ Adicionar produto</button></div>
          </form>
        </section>
        <section class="admin-box" aria-labelledby="adminProductsTitle">
          <h4 id="adminProductsTitle">Produtos do cardápio <span class="badge-admin">${adminProducts.length}</span></h4>
          <div class="admin-product-list">${rows || '<p class="admin-help">Nenhum produto cadastrado.</p>'}</div>
        </section>
        <div class="admin-actions">
          <button type="button" class="btn btn-danger" data-action="restore-defaults">Restaurar cardápio original</button>
          <button type="button" class="btn btn-outline" data-action="logout">Sair do painel</button>
        </div>`;
    }

    async function loadAdminPanel(message = "") {
      renderAdminLoading();
      const data = await adminRequest("/api/admin/menu");
      adminCategories = data.categories || [];
      adminProducts = data.products || [];
      renderAdminPanel(message);
    }

    async function openAdminPanel(event) {
      lastAdminTrigger = event?.currentTarget || document.getElementById("adminToggleBtn");
      adminOverlay.classList.add("open");
      adminOverlay.setAttribute("aria-hidden", "false");
      renderAdminLoading();
      try {
        const session = await adminRequest("/api/admin/session");
        if (session.authenticated) await loadAdminPanel();
        else renderAdminLogin();
      } catch (error) {
        if (!document.getElementById("adminLoginForm")) {
          adminBody.innerHTML = `<p class="admin-status" role="alert">${escapeHtml(error.message)} <button type="button" class="btn btn-outline" data-action="retry-admin">Tentar novamente</button></p>`;
        }
      }
    }

    function closeAdminPanel() {
      adminOverlay.classList.remove("open");
      adminOverlay.setAttribute("aria-hidden", "true");
      lastAdminTrigger?.focus?.();
    }

    function setAdminStatus(message, isError = false) {
      const status = document.getElementById("adminStatus");
      if (!status) return;
      status.textContent = message;
      status.setAttribute("role", isError ? "alert" : "status");
    }

    async function refreshAfterAdminChange(message) {
      await loadPublicMenu();
      await loadAdminPanel(message);
    }

    adminButtons.forEach(button => button?.addEventListener("click", openAdminPanel));
    document.getElementById("closeAdminBtn").addEventListener("click", closeAdminPanel);
    adminOverlay.addEventListener("click", event => {
      if (event.target === adminOverlay) closeAdminPanel();
    });

    adminBody.addEventListener("submit", async event => {
      event.preventDefault();
      const form = event.target;
      const submitButton = form.querySelector('button[type="submit"]');
      if (submitButton) submitButton.disabled = true;
      try {
        if (form.id === "adminLoginForm") {
          const password = document.getElementById("adminPassword").value;
          await adminRequest("/api/admin/login", { method: "POST", body: { password } });
          await loadAdminPanel("Acesso liberado.");
        } else if (form.id === "adminCategoryForm") {
          await adminRequest("/api/admin/categories", { method: "POST", body: { name: new FormData(form).get("name") } });
          await refreshAfterAdminChange("Categoria adicionada.");
        } else if (form.id === "adminProductForm") {
          const values = Object.fromEntries(new FormData(form));
          await adminRequest("/api/admin/products", { method: "POST", body: values });
          await refreshAfterAdminChange("Produto adicionado.");
        }
      } catch (error) {
        setAdminStatus(error.message, true);
        if (form.id === "adminLoginForm") document.getElementById("adminPassword")?.select();
      } finally {
        if (submitButton?.isConnected) submitButton.disabled = false;
      }
    });

    adminBody.addEventListener("click", async event => {
      const button = event.target.closest("button[data-action]");
      if (!button) return;
      const action = button.dataset.action;
      const id = button.dataset.id;
      button.disabled = true;
      try {
        if (action === "save-product") {
          const row = adminBody.querySelector(`[data-product-row="${CSS.escape(id)}"]`);
          const value = field => row.querySelector(`[data-field="${field}"]`).value;
          await adminRequest(`/api/admin/products/${encodeURIComponent(id)}`, {
            method: "PUT",
            body: { name: value("name"), categoryId: value("categoryId"), price: value("price"), description: value("description") },
          });
          await refreshAfterAdminChange("Produto atualizado.");
        } else if (action === "delete-product") {
          if (!confirm("Excluir este produto do cardápio?")) return;
          await adminRequest(`/api/admin/products/${encodeURIComponent(id)}`, { method: "DELETE" });
          await refreshAfterAdminChange("Produto excluído.");
        } else if (action === "delete-category") {
          if (!confirm("Excluir esta categoria e todos os produtos dela? Essa ação não pode ser desfeita.")) return;
          await adminRequest(`/api/admin/categories/${encodeURIComponent(id)}`, { method: "DELETE" });
          await refreshAfterAdminChange("Categoria excluída.");
        } else if (action === "restore-defaults") {
          const confirmed = confirm("Restaurar o cardápio inicial? Isso remove as categorias, os produtos e as alterações feitas depois. Esta ação não pode ser desfeita.");
          if (!confirmed) return;
          await adminRequest("/api/admin/restore", { method: "POST", body: { confirm: "RESTAURAR_CARDAPIO_ORIGINAL" } });
          await refreshAfterAdminChange("Cardápio original restaurado.");
        } else if (action === "logout") {
          await adminRequest("/api/admin/logout", { method: "POST", body: {} });
          renderAdminLogin("Você saiu do painel.");
        } else if (action === "retry-admin") {
          await openAdminPanel({ currentTarget: button });
        }
      } catch (error) {
        setAdminStatus(error.message, true);
      } finally {
        if (button.isConnected) button.disabled = false;
      }
    });

    // TEMA CLARO / ESCURO COM REVELAÇÃO CIRCULAR E FALLBACK SUAVE
    function setThemeInstant(theme) {
      document.documentElement.setAttribute("data-theme", theme);
      themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
    }

    let themeFallbackTimer;
    function changeThemeWithReveal(event) {
      const current = document.documentElement.getAttribute("data-theme");
      const next = current === "dark" ? "light" : "dark";

      const buttonRect = themeToggle.getBoundingClientRect();
      const hasPointerPosition = event.detail > 0;
      const x = hasPointerPosition ? event.clientX : buttonRect.left + buttonRect.width / 2;
      const y = hasPointerPosition ? event.clientY : buttonRect.top + buttonRect.height / 2;
      const radius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      document.documentElement.style.setProperty("--theme-x", `${x}px`);
      document.documentElement.style.setProperty("--theme-y", `${y}px`);
      document.documentElement.style.setProperty("--theme-radius", `${radius}px`);

      try {
        localStorage.setItem("formiguinhas_theme_v5", next);
      } catch (e) {}

      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (document.startViewTransition && !reduceMotion) {
        document.startViewTransition(() => {
          setThemeInstant(next);
        });
      } else {
        if (!reduceMotion) {
          document.documentElement.classList.add("theme-transitioning");
          clearTimeout(themeFallbackTimer);
          themeFallbackTimer = setTimeout(() => {
            document.documentElement.classList.remove("theme-transitioning");
          }, 760);
        }
        setThemeInstant(next);
      }
    }

    let savedTheme = "dark";
    try {
      savedTheme = localStorage.getItem("formiguinhas_theme_v5") || "dark";
    } catch (e) {}
    setThemeInstant(savedTheme);

    themeToggle.addEventListener("click", changeThemeWithReveal);

    // OBSERVADOR REVERSÍVEL: SEMPRE APARECE AO ROLAR PARA CIMA E PARA BAIXO
    let revealObserver;
    function setupRevealObserver() {
      const elements = document.querySelectorAll(".reveal");
      if (!("IntersectionObserver" in window)) {
        elements.forEach(el => el.classList.add("is-visible"));
        return;
      }

      if (!revealObserver) {
        revealObserver = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
            } else {
              entry.target.classList.remove("is-visible");
            }
          });
        }, {
          threshold: 0.06,
          rootMargin: "0px 0px -20px 0px"
        });
      }

      elements.forEach(el => {
        revealObserver.observe(el);
      });
    }

    // INICIALIZAÇÃO E ATUALIZAÇÃO COMPARTILHADA DO CARDÁPIO
    renderCart();
    loadPublicMenu().catch(() => {
      menuSections.innerHTML = '<p class="catalog-message" role="status">Não foi possível carregar o cardápio agora. Atualize a página em instantes.</p>';
    });
    window.setInterval(() => {
      if (!document.hidden) loadPublicMenu().catch(() => {});
    }, 60000);
    onScroll();
