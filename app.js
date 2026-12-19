const PAGE_SIZE = 48;

const state = {
  data: null,
  tab: "apis",
  view: "cards",
  query: "",
  category: "ALL",
  auth: "ALL",
  https: "ALL",
  cors: "ALL",
  mcpAuth: "ALL",
  mcpTransport: "ALL",
  page: 1,
  filtered: [],
};

const els = {
  statsLine: document.getElementById("statsLine"),
  tabApis: document.getElementById("tabApis"),
  tabMcp: document.getElementById("tabMcp"),
  randomBtn: document.getElementById("randomBtn"),
  themeToggle: document.getElementById("themeToggle"),
  sidebar: document.getElementById("sidebar"),
  catCount: document.getElementById("catCount"),
  catSearch: document.getElementById("catSearch"),
  categoryList: document.getElementById("categoryList"),
  searchInput: document.getElementById("searchInput"),
  viewCards: document.getElementById("viewCards"),
  viewTable: document.getElementById("viewTable"),
  apiFilters: document.getElementById("apiFilters"),
  mcpFilters: document.getElementById("mcpFilters"),
  categorySelect: document.getElementById("categorySelect"),
  authSelect: document.getElementById("authSelect"),
  httpsSelect: document.getElementById("httpsSelect"),
  corsSelect: document.getElementById("corsSelect"),
  resetFilters: document.getElementById("resetFilters"),
  mcpAuthSelect: document.getElementById("mcpAuthSelect"),
  mcpTransportSelect: document.getElementById("mcpTransportSelect"),
  resetMcpFilters: document.getElementById("resetMcpFilters"),
  resultsCount: document.getElementById("resultsCount"),
  activeFilterSummary: document.getElementById("activeFilterSummary"),
  resultsContainer: document.getElementById("resultsContainer"),
  pagination: document.getElementById("pagination"),
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : "#";
  } catch {
    return "#";
  }
}

function authBadgeClass(auth) {
  return auth === "No" ? "badge-ok" : "badge-warn";
}

function boolBadgeClass(val) {
  if (val === "Yes") return "badge-ok";
  if (val === "No") return "badge-no";
  return "";
}

function initTheme() {
  const saved = localStorage.getItem("theme") || "dark";
  document.documentElement.setAttribute("data-theme", saved);
  els.themeToggle.textContent = saved === "dark" ? "☀️" : "🌙";
}

function toggleTheme() {
  const cur = document.documentElement.getAttribute("data-theme") || "dark";
  const next = cur === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("theme", next);
  els.themeToggle.textContent = next === "dark" ? "☀️" : "🌙";
}

function populateSelects() {
  const { categories, authTypes, apis, mcpServers } = state.data;
  const counts = {};
  for (const a of apis) {
    counts[a.category] = (counts[a.category] || 0) + 1;
  }

  els.catCount.textContent = categories.length;
  els.categorySelect.innerHTML =
    `<option value="ALL">All Categories (${apis.length})</option>` +
    categories
      .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)} (${counts[c] || 0})</option>`)
      .join("");

  els.authSelect.innerHTML =
    `<option value="ALL">All Auth Types</option>` +
    authTypes
      .map((a) => `<option value="${escapeHtml(a)}">${a === "No" ? "No Auth" : escapeHtml(a)}</option>`)
      .join("");

  const mcpAuths = [...new Set(mcpServers.map((m) => m.auth))].sort();
  els.mcpAuthSelect.innerHTML =
    `<option value="ALL">All Auth Types</option>` +
    mcpAuths
      .map((a) => `<option value="${escapeHtml(a)}">${a === "No" ? "No Auth" : escapeHtml(a)}</option>`)
      .join("");

  renderCategorySidebar("");
}

function renderCategorySidebar(filterText) {
  const { categories, apis } = state.data;
  const counts = {};
  for (const a of apis) counts[a.category] = (counts[a.category] || 0) + 1;

  const q = filterText.trim().toLowerCase();
  const visible = categories.filter((c) => c.toLowerCase().includes(q));

  const items = [
    `<li><button class="cat-btn ${state.category === "ALL" ? "active" : ""}" data-cat="ALL"><span>All Categories</span><span class="cat-count">${apis.length}</span></button></li>`,
    ...visible.map(
      (c) =>
        `<li><button class="cat-btn ${state.category === c ? "active" : ""}" data-cat="${escapeHtml(c)}"><span>${escapeHtml(c)}</span><span class="cat-count">${counts[c] || 0}</span></button></li>`
    ),
  ];
  els.categoryList.innerHTML = items.join("");
}

function applyFilters() {
  const q = state.query.trim().toLowerCase();
  if (state.tab === "apis") {
    state.filtered = state.data.apis.filter((item) => {
      if (state.category !== "ALL" && item.category !== state.category) return false;
      if (state.auth !== "ALL" && item.auth !== state.auth) return false;
      if (state.https !== "ALL" && item.https !== state.https) return false;
      if (state.cors !== "ALL" && item.cors !== state.cors) return false;
      if (q) {
        const hay = `${item.name} ${item.description} ${item.category} ${item.url}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  } else {
    state.filtered = state.data.mcpServers.filter((item) => {
      if (state.mcpAuth !== "ALL" && item.auth !== state.mcpAuth) return false;
      if (state.mcpTransport !== "ALL" && !item.transport.includes(state.mcpTransport)) return false;
      if (q) {
        const hay = `${item.name} ${item.description} ${item.transport.join(" ")} ${item.url}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }
  state.page = 1;
  renderResults();
}

function renderResults() {
  const total = state.filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (state.page > totalPages) state.page = totalPages;

  const start = (state.page - 1) * PAGE_SIZE;
  const slice = state.filtered.slice(start, start + PAGE_SIZE);

  els.resultsCount.textContent =
    total === 0
      ? "No matching results"
      : `Showing ${start + 1}–${Math.min(start + PAGE_SIZE, total)} of ${total.toLocaleString()} ${state.tab === "apis" ? "APIs" : "MCP servers"}`;

  if (state.tab === "apis") {
    const parts = [];
    if (state.category !== "ALL") parts.push(`Category: ${state.category}`);
    if (state.auth !== "ALL") parts.push(`Auth: ${state.auth}`);
    if (state.https !== "ALL") parts.push(`HTTPS: ${state.https}`);
    if (state.cors !== "ALL") parts.push(`CORS: ${state.cors}`);
    els.activeFilterSummary.textContent = parts.join(" · ");
  } else {
    const parts = [];
    if (state.mcpAuth !== "ALL") parts.push(`Auth: ${state.mcpAuth}`);
    if (state.mcpTransport !== "ALL") parts.push(`Transport: ${state.mcpTransport}`);
    els.activeFilterSummary.textContent = parts.join(" · ");
  }

  if (total === 0) {
    els.resultsContainer.className = "cards-grid";
    els.resultsContainer.innerHTML = `<div class="empty-state">No entries match your search/filters. Try clearing filters.</div>`;
    els.pagination.innerHTML = "";
    return;
  }

  if (state.view === "cards") {
    els.resultsContainer.className = "cards-grid";
    els.resultsContainer.innerHTML = slice
      .map((item) => (state.tab === "apis" ? renderApiCard(item) : renderMcpCard(item)))
      .join("");
  } else {
    els.resultsContainer.className = "table-wrap";
    els.resultsContainer.innerHTML =
      state.tab === "apis" ? renderApiTable(slice) : renderMcpTable(slice);
  }

  renderPagination(totalPages);
}

function renderApiCard(item) {
  const href = safeUrl(item.url);
  return `
    <article class="api-card">
      <div>
        <div class="card-top">
          <h3 class="api-title"><a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.name)} ↗</a></h3>
          <span class="badge badge-cat">${escapeHtml(item.category)}</span>
        </div>
        <p class="api-desc">${escapeHtml(item.description)}</p>
      </div>
      <div class="card-footer">
        <div class="badges">
          <span class="badge ${authBadgeClass(item.auth)}">Auth: ${item.auth === "No" ? "None" : escapeHtml(item.auth)}</span>
          <span class="badge ${boolBadgeClass(item.https)}">HTTPS: ${escapeHtml(item.https)}</span>
          <span class="badge ${boolBadgeClass(item.cors)}">CORS: ${escapeHtml(item.cors)}</span>
        </div>
        <button class="copy-btn" data-copy="${escapeHtml(href)}">Copy</button>
      </div>
    </article>`;
}

function renderMcpCard(item) {
  const href = safeUrl(item.url);
  const installHtml = (item.installs || [])
    .map((ins) => `<a class="badge" href="${escapeHtml(safeUrl(ins.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(ins.label)} ↗</a>`)
    .join("");
  const transports = (item.transport || [])
    .map((t) => `<span class="badge badge-cat">${escapeHtml(t)}</span>`)
    .join("");

  return `
    <article class="api-card">
      <div>
        <div class="card-top">
          <h3 class="api-title"><a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.name)} ↗</a></h3>
          <span class="badge ${authBadgeClass(item.auth)}">Auth: ${item.auth === "No" ? "None" : escapeHtml(item.auth)}</span>
        </div>
        <p class="api-desc">${escapeHtml(item.description)}</p>
      </div>
      <div class="card-footer">
        <div class="badges">${transports}${installHtml}</div>
        <button class="copy-btn" data-copy="${escapeHtml(href)}">Copy</button>
      </div>
    </article>`;
}

function renderApiTable(items) {
  return `
    <table class="api-table">
      <thead>
        <tr>
          <th>API</th>
          <th>Category</th>
          <th>Description</th>
          <th>Auth</th>
          <th>HTTPS</th>
          <th>CORS</th>
        </tr>
      </thead>
      <tbody>
        ${items
          .map((item) => {
            const href = safeUrl(item.url);
            return `<tr>
              <td><a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer"><strong>${escapeHtml(item.name)}</strong> ↗</a></td>
              <td><span class="badge badge-cat">${escapeHtml(item.category)}</span></td>
              <td>${escapeHtml(item.description)}</td>
              <td><span class="badge ${authBadgeClass(item.auth)}">${item.auth === "No" ? "None" : escapeHtml(item.auth)}</span></td>
              <td><span class="badge ${boolBadgeClass(item.https)}">${escapeHtml(item.https)}</span></td>
              <td><span class="badge ${boolBadgeClass(item.cors)}">${escapeHtml(item.cors)}</span></td>
            </tr>`;
          })
          .join("")}
      </tbody>
    </table>`;
}

function renderMcpTable(items) {
  return `
    <table class="api-table">
      <thead>
        <tr>
          <th>Server</th>
          <th>Description</th>
          <th>Auth</th>
          <th>Transport</th>
          <th>Links</th>
        </tr>
      </thead>
      <tbody>
        ${items
          .map((item) => {
            const href = safeUrl(item.url);
            const links = (item.installs || [])
              .map((ins) => `<a href="${escapeHtml(safeUrl(ins.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(ins.label)}</a>`)
              .join(" · ");
            return `<tr>
              <td><a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer"><strong>${escapeHtml(item.name)}</strong> ↗</a></td>
              <td>${escapeHtml(item.description)}</td>
              <td><span class="badge ${authBadgeClass(item.auth)}">${item.auth === "No" ? "None" : escapeHtml(item.auth)}</span></td>
              <td>${(item.transport || []).map((t) => `<span class="badge badge-cat">${escapeHtml(t)}</span>`).join(" ")}</td>
              <td>${links || "–"}</td>
            </tr>`;
          })
          .join("")}
      </tbody>
    </table>`;
}

function renderPagination(totalPages) {
  if (totalPages <= 1) {
    els.pagination.innerHTML = "";
    return;
  }
  const btns = [];
  btns.push(`<button class="btn btn-sm btn-ghost" data-page="${state.page - 1}" ${state.page === 1 ? "disabled" : ""}>← Prev</button>`);
  const windowStart = Math.max(1, state.page - 2);
  const windowEnd = Math.min(totalPages, state.page + 2);
  if (windowStart > 1) {
    btns.push(`<button class="btn btn-sm btn-ghost" data-page="1">1</button>`);
    if (windowStart > 2) btns.push(`<span class="muted">…</span>`);
  }
  for (let p = windowStart; p <= windowEnd; p++) {
    btns.push(`<button class="btn btn-sm ${p === state.page ? "active" : "btn-ghost"}" data-page="${p}">${p}</button>`);
  }
  if (windowEnd < totalPages) {
    if (windowEnd < totalPages - 1) btns.push(`<span class="muted">…</span>`);
    btns.push(`<button class="btn btn-sm btn-ghost" data-page="${totalPages}">${totalPages}</button>`);
  }
  btns.push(`<button class="btn btn-sm btn-ghost" data-page="${state.page + 1}" ${state.page === totalPages ? "disabled" : ""}>Next →</button>`);
  els.pagination.innerHTML = btns.join("");
}

function switchTab(tab) {
  state.tab = tab;
  els.tabApis.classList.toggle("active", tab === "apis");
  els.tabMcp.classList.toggle("active", tab === "mcp");
  els.tabApis.setAttribute("aria-selected", String(tab === "apis"));
  els.tabMcp.setAttribute("aria-selected", String(tab === "mcp"));
  els.apiFilters.classList.toggle("hidden", tab !== "apis");
  els.mcpFilters.classList.toggle("hidden", tab !== "mcp");
  els.sidebar.classList.toggle("hidden", tab !== "apis");
  document.querySelector(".layout").style.gridTemplateColumns = tab === "apis" ? "" : "1fr";
  els.searchInput.placeholder =
    tab === "apis"
      ? "Search APIs by name, description, or category…"
      : "Search MCP servers by name, description, or transport…";
  applyFilters();
}

function bindEvents() {
  els.themeToggle.addEventListener("click", toggleTheme);
  els.tabApis.addEventListener("click", () => switchTab("apis"));
  els.tabMcp.addEventListener("click", () => switchTab("mcp"));

  let timer;
  els.searchInput.addEventListener("input", (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.query = e.target.value;
      applyFilters();
    }, 120);
  });

  els.catSearch.addEventListener("input", (e) => {
    renderCategorySidebar(e.target.value);
  });

  els.categoryList.addEventListener("click", (e) => {
    const btn = e.target.closest(".cat-btn");
    if (!btn) return;
    state.category = btn.dataset.cat;
    els.categorySelect.value = state.category;
    renderCategorySidebar(els.catSearch.value);
    applyFilters();
  });

  els.categorySelect.addEventListener("change", (e) => {
    state.category = e.target.value;
    renderCategorySidebar(els.catSearch.value);
    applyFilters();
  });

  els.authSelect.addEventListener("change", (e) => {
    state.auth = e.target.value;
    applyFilters();
  });
  els.httpsSelect.addEventListener("change", (e) => {
    state.https = e.target.value;
    applyFilters();
  });
  els.corsSelect.addEventListener("change", (e) => {
    state.cors = e.target.value;
    applyFilters();
  });
  els.mcpAuthSelect.addEventListener("change", (e) => {
    state.mcpAuth = e.target.value;
    applyFilters();
  });
  els.mcpTransportSelect.addEventListener("change", (e) => {
    state.mcpTransport = e.target.value;
    applyFilters();
  });

  els.resetFilters.addEventListener("click", () => {
    state.query = "";
    state.category = "ALL";
    state.auth = "ALL";
    state.https = "ALL";
    state.cors = "ALL";
    els.searchInput.value = "";
    els.categorySelect.value = "ALL";
    els.authSelect.value = "ALL";
    els.httpsSelect.value = "ALL";
    els.corsSelect.value = "ALL";
    renderCategorySidebar(els.catSearch.value);
    applyFilters();
  });

  els.resetMcpFilters.addEventListener("click", () => {
    state.query = "";
    state.mcpAuth = "ALL";
    state.mcpTransport = "ALL";
    els.searchInput.value = "";
    els.mcpAuthSelect.value = "ALL";
    els.mcpTransportSelect.value = "ALL";
    applyFilters();
  });

  els.viewCards.addEventListener("click", () => {
    state.view = "cards";
    els.viewCards.classList.add("active");
    els.viewTable.classList.remove("active");
    renderResults();
  });

  els.viewTable.addEventListener("click", () => {
    state.view = "table";
    els.viewTable.classList.add("active");
    els.viewCards.classList.remove("active");
    renderResults();
  });

  els.pagination.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-page]");
    if (!btn || btn.disabled) return;
    state.page = Number(btn.dataset.page);
    renderResults();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  els.resultsContainer.addEventListener("click", async (e) => {
    const btn = e.target.closest(".copy-btn");
    if (!btn) return;
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      const orig = btn.textContent;
      btn.textContent = "Copied!";
      setTimeout(() => { btn.textContent = orig; }, 1200);
    } catch {
      btn.textContent = "Failed";
    }
  });

  els.randomBtn.addEventListener("click", () => {
    if (!state.filtered.length) return;
    const pick = state.filtered[Math.floor(Math.random() * state.filtered.length)];
    window.open(safeUrl(pick.url), "_blank", "noopener,noreferrer");
  });
}

async function init() {
  initTheme();
  bindEvents();
  try {
    const res = await fetch("data.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.data = await res.json();
    const { totalApis, totalCategories, totalMcp } = state.data.stats;
    els.statsLine.textContent = `${totalApis.toLocaleString()} APIs · ${totalCategories} Categories · ${totalMcp} MCP Servers`;
    populateSelects();
    applyFilters();
  } catch (err) {
    els.resultsCount.textContent = "Failed to load directory data";
    els.resultsContainer.innerHTML = `<div class="empty-state">Error loading data.json: ${escapeHtml(err.message)}</div>`;
  }
}

init();
