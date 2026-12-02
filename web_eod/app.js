/* MuleHunter EOD — Interactive Client (Single Optimal Mode: Ensemble + Graph 2-Pass F1) */
(() => {
  const state = {
    data: null,
    activeView: "home",
    activeRingId: null,
    stageFilter: "ALL",
    searchQuery: "",
    cy: null,
    pendingStrRingId: "",
  };

  // ---------- Formatters ----------
  const fmtInt = (n) => Number(n || 0).toLocaleString("vi-VN");
  const fmtVndShort = (v) => {
    const val = Number(v || 0);
    if (val >= 1e12) return `${(val / 1e12).toFixed(2).replace(".", ",")} nghìn tỷ`;
    if (val >= 1e9) return `${(val / 1e9).toFixed(2).replace(".", ",")} tỷ VNĐ`;
    if (val >= 1e6) return `${(val / 1e6).toFixed(1).replace(".", ",")} triệu VNĐ`;
    return `${fmtInt(val)} VNĐ`;
  };
  const esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove("show"), 3200);
  }

  // ---------- Navigation ----------
  function switchView(viewName) {
    state.activeView = viewName;
    document.querySelectorAll(".view-panel").forEach((p) => p.classList.remove("active"));
    const target = document.getElementById(`view-${viewName}`);
    if (target) target.classList.add("active");

    let matchedNav = false;
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      const isMatch = !matchedNav && btn.dataset.view === viewName && btn.id !== "nav-eod-upload";
      if (isMatch) matchedNav = true;
      btn.classList.toggle("active", isMatch);
    });

    if (viewName === "graph") {
      renderRingList();
      setTimeout(() => renderCytoscape(state.activeRingId || state.data?.rings?.[0]?.ring_id), 40);
    } else if (viewName === "alerts") {
      renderAlertsTable();
    } else if (viewName === "flow") {
      renderFlowTable();
    } else if (viewName === "str") {
      renderStrList();
    }
  }

  // ---------- Data Loading (Locked Single Optimal Mode F1) ----------
  async function loadState() {
    const resp = await fetch("/api/state?mode=F1");
    if (!resp.ok) {
      showToast("Không thể tải dữ liệu đối soát từ máy chủ.");
      return;
    }
    state.data = await resp.json();
    if (!state.activeRingId && state.data.rings?.length) {
      state.activeRingId = state.data.rings[0].ring_id;
    }
    renderAll();
  }

  async function uploadCsvFile(file) {
    if (!file) return;
    const dropStatus = document.getElementById("dropzone-status");
    dropStatus.textContent = `Đang chạy Batch EOD Pipeline trên ${file.name}...`;
    try {
      const resp = await fetch(
        `/api/scan-eod?mode=F1&filename=${encodeURIComponent(file.name)}`,
        {
          method: "POST",
          headers: { "Content-Type": "text/csv; charset=utf-8", "X-Filename": encodeURIComponent(file.name) },
          body: file,
        }
      );
      const json = await resp.json();
      if (!resp.ok || json.error) {
        showToast(json.error || "Lỗi xử lý file CSV.");
        dropStatus.textContent = "Thả tệp .csv cuối ngày hoặc nhấn chọn";
        return;
      }
      state.data = json;
      state.activeRingId = json.rings?.[0]?.ring_id || null;
      renderAll();
      dropStatus.textContent = `Đã đối soát xong (${json.latency_ms} ms) — Thả tệp khác để chạy mới`;
      showToast(`Đối soát xong ${fmtInt(json.summary.total_transactions)} dòng · Phát hiện ${json.summary.ring_count} ổ rửa tiền!`);
    } catch (err) {
      showToast("Lỗi kết nối khi tải file CSV.");
      dropStatus.textContent = "Thả tệp .csv cuối ngày hoặc nhấn chọn";
    }
  }

  // ---------- Render All ----------
  function renderAll() {
    const d = state.data;
    if (!d) return;
    const s = d.summary;

    document.getElementById("nav-alert-count").textContent = fmtInt(s.flagged_count);
    document.getElementById("nav-ring-count").textContent = fmtInt(s.ring_count);
    document.getElementById("hero-batch-id").textContent = d.batch_id;

    const topRing = d.rings?.[0];
    if (topRing) {
      const isFrozen = (d.frozen_rings || []).includes(topRing.ring_id);
      document.getElementById("hero-ring-title").textContent = `${topRing.ring_id} · ${topRing.topology}`;
      document.getElementById("hero-ring-meta").textContent =
        `${topRing.account_count} tài khoản trung gian · ${topRing.tx_count} giao dịch · Tổng ${fmtVndShort(topRing.total_vnd)}`;
      document.getElementById("hero-ring-stage").textContent =
        `${topRing.seed_count} trực tiếp · ${topRing.expanded_count} liên đới${topRing.backtraced_count ? ` · ${topRing.backtraced_count} truy ngược` : ""} · Risk ${topRing.max_risk.toFixed(2)}`;
      const badge = document.getElementById("hero-ring-badge");
      badge.className = `status-pill ${isFrozen ? "mint" : "danger"}`;
      badge.innerHTML = `<span class="dot"></span><span>${isFrozen ? "Đã khoanh vùng" : topRing.severity}</span>`;
    } else {
      document.getElementById("hero-ring-title").textContent = "Chưa ghi nhận ổ rửa tiền vượt ngưỡng";
      document.getElementById("hero-ring-meta").textContent = "Toàn bộ lô giao dịch nằm trong vùng an toàn.";
      document.getElementById("hero-ring-stage").textContent = "0 trực tiếp · 0 liên đới";
      const badge = document.getElementById("hero-ring-badge");
      badge.className = "status-pill mint";
      badge.innerHTML = `<span class="dot"></span><span>An toàn</span>`;
    }

    // KPI Strip
    document.getElementById("kpi-total-tx").textContent = fmtInt(s.total_transactions);
    document.getElementById("kpi-latency").textContent = `Quét xong trong ${d.latency_ms} ms`;
    document.getElementById("kpi-flagged").textContent = fmtInt(s.flagged_count);
    document.getElementById("kpi-stage-split").textContent =
      `${s.seed_v1_count} trực tiếp · ${s.expanded_v2_count} liên đới${s.backtraced_count ? ` · ${s.backtraced_count} truy ngược` : ""}`;
    document.getElementById("kpi-rings").textContent = fmtInt(s.ring_count);
    document.getElementById("kpi-clean-pct").textContent = `${s.clean_pass_pct}% giao dịch sạch`;
    document.getElementById("kpi-risk-vnd").textContent = fmtVndShort(s.total_risk_vnd);
    document.getElementById("kpi-sub400").textContent = `${fmtInt(s.sub_400m_structuring_count)} ca chia nhỏ <400M`;

    renderChart(d.chart_series || [], d.chart_title, d.chart_metric);
    renderRecommendations(d.recommendations || [], d.frozen_rings || []);
    renderActivityFeed(d.activity_log || []);

    const m = d.model_info || {};
    const heroBadge = document.getElementById("hero-engine-badge");
    if (heroBadge) heroBadge.textContent = m.engine_badge || m.version || "XGBoost 60f · Graph 2-Pass";
    document.getElementById("m-version").textContent = m.version || "XGBoost 60f + 2-Pass";
    document.getElementById("m-f1").textContent = `${m.test_f1_pct ?? 76.5}% / ${m.test_precision_pct ?? 90.4}%`;
    document.getElementById("m-auc").textContent = `${m.test_roc_auc ?? 0.9930} / ${m.test_pr_auc ?? 0.7874}`;
    document.getElementById("m-latency").textContent = `${d.latency_per_10k_sec ?? 0.45} giây / 10k dòng`;
    document.getElementById("m-progress-text").textContent =
      `Đối soát xong ${fmtInt(s.total_transactions)} GD lúc ${d.scanned_at || "vừa xong"}`;

    if (state.activeView === "alerts") renderAlertsTable();
    if (state.activeView === "graph") {
      renderRingList();
      renderCytoscape(state.activeRingId || topRing?.ring_id);
    }
    if (state.activeView === "flow") renderFlowTable();
    if (state.activeView === "str") renderStrList();
  }

  function fmtAxisTick(n) {
    if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
    return String(Math.round(n));
  }

  function renderChart(series, title, metric) {
    const titleEl = document.getElementById("chart-section-title");
    if (titleEl && title) titleEl.textContent = title;
    const container = document.getElementById("daily-bars");
    const yAxis = document.getElementById("chart-y-axis");
    const xAxis = document.getElementById("chart-x-axis");
    if (!series.length) {
      container.innerHTML = "";
      yAxis.innerHTML = "";
      xAxis.innerHTML = "";
      return;
    }

    const vals = series.map((b) => Number(b.value ?? b.flagged ?? b.count ?? 0));
    const maxVal = Math.max(1, ...vals);
    const niceMax = maxVal <= 5 ? 5 : maxVal <= 20 ? Math.ceil(maxVal / 4) * 4 : Math.ceil(maxVal / 10) * 10;

    yAxis.innerHTML = [niceMax, niceMax * 0.75, niceMax * 0.5, niceMax * 0.25, 0]
      .map((v) => `<span>${fmtAxisTick(v)}</span>`)
      .join("");

    container.innerHTML = series
      .map((b) => {
        const v = Number(b.value ?? b.flagged ?? b.count ?? 0);
        const pct = v === 0 ? 3 : Math.max(8, Math.round((v / niceMax) * 100));
        const unit = metric === "flagged" ? `${fmtInt(b.flagged)} cảnh báo / ${fmtInt(b.count)} GD` : `${fmtInt(b.count)} GD (0 cảnh báo)`;
        return `
          <div class="bar-item ${b.is_peak ? "is-current" : ""}" style="height:${pct}%;${v === 0 ? "opacity:0.35;" : ""}" data-jump="alerts">
            <span class="bar-tooltip mono">${esc(b.label)} · ${unit}</span>
          </div>
        `;
      })
      .join("");

    // Render up to 6 evenly spaced real date/hour labels on X-axis
    const tickCount = Math.min(6, series.length);
    const ticks = [];
    for (let k = 0; k < tickCount; k++) {
      const idx = tickCount === 1 ? 0 : Math.round((k * (series.length - 1)) / (tickCount - 1));
      ticks.push(series[idx].label);
    }
    xAxis.innerHTML = ticks.map((lbl) => `<span>${esc(lbl)}</span>`).join("");
  }

  function renderRecommendations(recs, frozenRings) {
    const box = document.getElementById("action-cards-container");
    if (!box) return;
    box.innerHTML = recs
      .map((rc) => {
        const isFrozen = rc.action === "freeze" && frozenRings.includes(rc.target);
        const title = isFrozen ? `Đã khoanh vùng ${rc.target}` : rc.title;
        return `
          <button type="button" class="action-card ${rc.highlighted && !isFrozen ? "highlighted" : ""}"
                  data-rec-action="${esc(rc.action)}" data-rec-target="${esc(rc.target || "")}">
            <span class="action-card-head">
              <img src="/assets/icons/${esc(rc.icon || "imgContainer22.svg")}" alt="" width="16" height="16" />
              <span>${esc(title)}</span>
            </span>
            <span class="action-card-desc">${esc(rc.desc)}</span>
          </button>`;
      })
      .join("");
  }

  function renderActivityFeed(items) {
    const el = document.getElementById("activity-feed");
    el.innerHTML = items
      .map(
        (it) => `
      <div class="activity-item">
        <div class="avatar-circle ${it.tone === "mint" ? "mint" : ""}">${esc(it.initials)}</div>
        <div>
          <div class="activity-body">
            <strong>${esc(it.actor)}</strong> ${esc(it.text)}
            <span class="activity-highlight">${esc(it.highlight)}</span>
          </div>
          <div class="activity-time">${esc(it.time)}</div>
        </div>
      </div>`
      )
      .join("");
  }

  function renderAlertsTable() {
    const d = state.data;
    if (!d) return;
    const q = state.searchQuery.toLowerCase();
    let list = d.alerts || [];
    if (
      state.stageFilter === "Phát hiện trực tiếp" ||
      state.stageFilter === "Mở rộng liên đới" ||
      state.stageFilter === "Truy ngược lịch sử"
    ) {
      list = list.filter((a) => a.stage === state.stageFilter);
    } else if (state.stageFilter === "SUB400") {
      list = list.filter((a) => a.amount_vnd < 400_000_000);
    }
    if (q) {
      list = list.filter(
        (a) =>
          a.tx_id.toLowerCase().includes(q) ||
          a.src.toLowerCase().includes(q) ||
          a.dst.toLowerCase().includes(q) ||
          a.ring_id.toLowerCase().includes(q)
      );
    }

    document.getElementById("alerts-subtitle").textContent =
      `Hiển thị ${fmtInt(list.length)} / ${fmtInt(d.alerts.length)} cảnh báo. Nhấn vào một dòng để mở sơ đồ đường dây.`;

    const tbody = document.getElementById("alerts-tbody");
    tbody.innerHTML = list
      .map((a) => {
        const pillCls =
          a.stage === "Phát hiện trực tiếp"
            ? "danger"
            : a.stage === "Truy ngược lịch sử"
            ? "info"
            : "warning";
        return `
        <tr data-open-ring="${esc(a.ring_id)}">
          <th>${esc(a.tx_id)}</th>
          <td data-label="Thời gian" class="mono">${esc(a.timestamp)}</td>
          <td data-label="Ổ / Cụm" class="mono" style="color:var(--primary);font-weight:600;">${esc(a.ring_id)}</td>
          <td data-label="Nguồn → Đích" class="mono">${esc(a.src)} → ${esc(a.dst)}</td>
          <td data-label="Giá trị" class="mono">${esc(fmtVndShort(a.amount_vnd))}</td>
          <td data-label="Risk Score" class="mono" style="font-weight:600;color:${a.risk_score >= 0.75 ? "var(--danger)" : a.stage === "Truy ngược lịch sử" ? "#4338CA" : "var(--warning)"}">${a.risk_score.toFixed(4)}</td>
          <td data-label="Tầng"><span class="status-pill ${pillCls}"><span class="dot"></span><span>${esc(a.stage)}</span></span></td>
          <td data-label="Lý do AI">${esc(a.reasons[0] || "")}</td>
        </tr>`;
      })
      .join("");
  }

  function renderFlowTable() {
    const d = state.data;
    if (!d) return;
    const q = state.searchQuery.toLowerCase();
    let list = d.transactions_preview || [];
    if (q) {
      list = list.filter(
        (t) => t.tx_id.toLowerCase().includes(q) || t.src.toLowerCase().includes(q) || t.dst.toLowerCase().includes(q)
      );
    }
    document.getElementById("flow-tbody").innerHTML = list
      .map((t) => {
        const pill =
          t.stage === "Phát hiện trực tiếp"
            ? "danger"
            : t.stage === "Mở rộng liên đới"
            ? "warning"
            : t.stage === "Truy ngược lịch sử"
            ? "info"
            : "mint";
        return `
        <tr>
          <th>${esc(t.tx_id)}</th>
          <td data-label="Thời gian" class="mono">${esc(t.timestamp)}</td>
          <td data-label="Nguồn" class="mono">${esc(t.src)}</td>
          <td data-label="Đích" class="mono">${esc(t.dst)}</td>
          <td data-label="Giá trị" class="mono">${esc(fmtVndShort(t.amount_vnd))}</td>
          <td data-label="Kênh">${esc(t.channel)}</td>
          <td data-label="Risk" class="mono">${t.risk_score.toFixed(4)}</td>
          <td data-label="Trạng thái"><span class="status-pill ${pill}"><span class="dot"></span><span>${esc(t.stage)}</span></span></td>
        </tr>`;
      })
      .join("");
  }

  // ---------- Ring Graph Explorer (AntV G6 v5) ----------
  function renderRingList() {
    const rings = state.data?.rings || [];
    const frozen = state.data?.frozen_rings || [];
    const pane = document.getElementById("ring-list-pane");
    pane.innerHTML = rings
      .map((r) => {
        const isActive = r.ring_id === state.activeRingId;
        const isFrozen = frozen.includes(r.ring_id);
        return `
        <button type="button" class="ring-list-item ${isActive ? "active" : ""}" data-select-ring="${esc(r.ring_id)}">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <strong class="mono" style="font-size:12px;">${esc(r.ring_id)}</strong>
            <span class="status-pill ${isFrozen ? "mint" : "danger"}"><span class="dot"></span><span>${isFrozen ? "Đã khóa" : r.max_risk.toFixed(2)}</span></span>
          </div>
          <div style="font-size:12px;font-weight:500;color:var(--on-surface);margin-bottom:2px;">${esc(r.topology)}</div>
          <div style="font-size:11px;color:var(--on-surface-variant);" class="num">${r.account_count} TK · ${r.tx_count} GD${r.context_tx_count ? ` (+${r.context_tx_count} sao kê)` : ""} · ${esc(fmtVndShort(r.total_vnd))}</div>
        </button>`;
      })
      .join("");
  }

  function renderRingOverview(ring) {
    if (!ring) return;
    const topEdge = ring.edges[0];
    document.getElementById("graph-inspector").innerHTML = `
      <div class="section-title">Tổng quan ${esc(ring.ring_id)}</div>
      <div class="model-kv-list">
        <div class="model-kv"><span class="k">Mô hình đường dây</span><span class="v">${esc(ring.topology)}</span></div>
        <div class="model-kv"><span class="k">Tài khoản gắn cờ</span><span class="v">${ring.account_count}</span></div>
        <div class="model-kv"><span class="k">Trực tiếp / Liên đới / Truy ngược</span><span class="v teal">${ring.seed_count} / +${ring.expanded_count} / +${ring.backtraced_count || 0}</span></div>
        <div class="model-kv"><span class="k">Sao kê bổ sung (+1 hop)</span><span class="v">${ring.context_tx_count || 0} giao dịch</span></div>
        <div class="model-kv"><span class="k">Tổng dòng tiền gắn cờ</span><span class="v">${esc(fmtVndShort(ring.total_vnd))}</span></div>
        <div class="model-kv"><span class="k">Điểm rủi ro đỉnh</span><span class="v" style="color:var(--danger)">${ring.max_risk.toFixed(4)}</span></div>
      </div>
      <div class="section-title" style="margin-top:6px;">Dấu hiệu AI nổi bật</div>
      ${(topEdge?.reasons || []).map((rs) => `<div class="reason-pill">${esc(rs)}</div>`).join("")}
      <div style="font-size:11px;color:var(--outline);margin-top:4px;">Mẹo: Bấm nút <strong>+ Mở rộng sao kê</strong> ở góc trên bên trái đồ thị để hiện thêm toàn bộ giao dịch lịch sử nối trực tiếp (+1 hop) với tài khoản tâm ổ.</div>
    `;
  }

  function renderCytoscape(ringId) {
    const rings = state.data?.rings || [];
    const ring = rings.find((r) => r.ring_id === ringId) || rings[0];
    if (!ring) return;
    state.activeRingId = ring.ring_id;
    renderRingList();

    document.getElementById("graph-active-title").textContent =
      `${ring.ring_id} · ${ring.topology} (${ring.account_count} TK · ${fmtVndShort(ring.total_vnd)})`;

    if (!state.cy) {
      state.cy = window.MuleFlowGraph.create(document.getElementById("cy-graph"), {
        onSelectOverview: (r) => renderRingOverview(r),
        onSelectNode: (d, r) => {
          const note = d.is_context
            ? `Tài khoản này xuất hiện trong sao kê lịch sử (+1 hop) nối trực tiếp với tâm ổ ${esc(r.ring_id)} nhưng điểm AI dưới ngưỡng tự động — hiển thị để điều tra viên đối chiếu.`
            : `Nút này thuộc mạng lưới ${esc(r.ring_id)} được gom cụm tự động bởi Truy vết 2 vòng & Truy ngược sao kê lịch sử.`;
          document.getElementById("graph-inspector").innerHTML = `
            <div class="section-title">Tài khoản: ${esc(d.bank)} · ${esc(d.account)}</div>
            <div class="model-kv-list">
              <div class="model-kv"><span class="k">Vai trò đồ thị</span><span class="v teal">${esc(d.role)}</span></div>
              <div class="model-kv"><span class="k">Risk đỉnh</span><span class="v" style="color:${d.is_context ? "var(--on-surface-variant)" : "var(--danger)"}">${Number(d.risk).toFixed(4)}</span></div>
              <div class="model-kv"><span class="k">Bậc vào (Fan-in)</span><span class="v">${d.in_deg}</span></div>
              <div class="model-kv"><span class="k">Bậc ra (Fan-out)</span><span class="v">${d.out_deg}</span></div>
            </div>
            <div class="reason-pill">${note}</div>
          `;
        },
        onSelectEdge: (d) => {
          document.getElementById("graph-inspector").innerHTML = `
            <div class="section-title">Giao dịch ${esc(d.id)}</div>
            <div class="model-kv-list">
              <div class="model-kv"><span class="k">Thời gian</span><span class="v">${esc(d.timestamp)}</span></div>
              <div class="model-kv"><span class="k">Giá trị</span><span class="v">${esc(fmtVndShort(d.amount_vnd))}</span></div>
              <div class="model-kv"><span class="k">Risk Score</span><span class="v" style="color:${d.is_context ? "var(--on-surface-variant)" : "var(--danger)"}">${Number(d.risk).toFixed(4)}</span></div>
              <div class="model-kv"><span class="k">Tầng phát hiện</span><span class="v teal">${esc(d.stage)}</span></div>
              <div class="model-kv"><span class="k">Kênh</span><span class="v">${esc(d.channel)}</span></div>
            </div>
            <div class="section-title" style="margin-top:6px;">Giải thích AI (60 đặc trưng Batch EOD)</div>
            ${(d.reasons || []).map((rs) => `<div class="reason-pill">${esc(rs)}</div>`).join("")}
          `;
        },
      });
    }

    state.cy.setRing(ring);
    renderRingOverview(ring);
  }

  // ---------- Freeze & STR Dialog ----------
  async function freezeRing(ringId) {
    if (!ringId) return;
    const resp = await fetch("/api/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ring_id: ringId, action: "freeze" }),
    });
    const json = await resp.json();
    if (json.ok && state.data) {
      state.data.frozen_rings = json.frozen_rings;
      state.data.activity_log = json.activity_log;
      renderAll();
      showToast(`Đã khoanh vùng tạm khóa luồng chuyển nhanh cụm ${ringId}!`);
    }
  }

  async function openMemgraphDialog() {
    const dlg = document.getElementById("memgraph-dialog");
    const body = document.getElementById("mg-dialog-body");
    body.innerHTML = "<p>Đang kiểm tra kết nối Memgraph &amp; tạo truy vấn Cypher...</p>";
    dlg.showModal();
    const rid = state.activeRingId || state.data?.rings?.[0]?.ring_id || "";
    const resp = await fetch(`/api/memgraph/cypher?ring_id=${encodeURIComponent(rid)}`);
    const pack = await resp.json();
    state.lastCypherImport = pack.import_script || "";
    const st = pack.status || {};
    const pill = st.connected
      ? '<span class="status-pill mint"><span class="dot"></span><span>Memgraph Bolt :7687 Đang chạy</span></span>'
      : '<span class="status-pill warning"><span class="dot"></span><span>Memgraph chưa khởi chạy</span></span>';

    body.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
        <strong>Trạng thái cơ sở dữ liệu đồ thị</strong>
        ${pill}
      </div>
      ${
        st.connected
          ? `<p style="margin:0 0 12px;color:var(--on-surface-variant);">Đã sẵn sàng đồng bộ trực tiếp qua <code>${esc(st.bolt_uri)}</code> và mở giao diện trực quan tại <strong>Memgraph Lab (${esc(st.lab_url)})</strong>.</p>`
          : `<div style="background:var(--surface);border:1px solid var(--neutral-90);border-radius:8px;padding:10px 12px;margin-bottom:12px;">
               <div style="font-size:12px;font-weight:600;margin-bottom:4px;">Khởi chạy Memgraph + Memgraph Lab bằng 1 lệnh Docker:</div>
               <div class="cypher-block" style="margin:4px 0 0;">${esc(st.start_command || "docker compose -f docker-compose.memgraph.yml up -d")}</div>
             </div>`
      }
      <div class="section-title" style="margin-bottom:6px;">Truy vấn Cypher điều tra AML cho cụm ${esc(pack.ring_id)}</div>
      ${(pack.queries || [])
        .map(
          (q, idx) => `
          <div class="cypher-head">
            <span>${esc(q.title)}</span>
            <button type="button" class="chip-btn" data-copy-q="${idx}">Copy Cypher</button>
          </div>
          <pre class="cypher-block">${esc(q.cypher)}</pre>
        `
        )
        .join("")}
    `;
    body.querySelectorAll("[data-copy-q]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const q = pack.queries[Number(btn.dataset.copyQ)];
        if (!q) return;
        try {
          await navigator.clipboard.writeText(q.cypher);
          showToast(`Đã copy: ${q.title}`);
        } catch (_) {}
      });
    });
  }

  function openStrDialog(ringId) {
    const ring = (state.data?.rings || []).find((r) => r.ring_id === ringId) || state.data?.rings?.[0];
    state.pendingStrRingId = ring?.ring_id || "";
    const modelLabel = state.data?.model_info?.engine_badge || "XGBoost (60 đặc trưng) · Truy vết 2 vòng";
    const body = document.getElementById("str-dialog-body");
    body.innerHTML = ring
      ? `
        <p style="margin-top:0;">Hệ thống sẽ tổng hợp chứng từ cho cụm <strong>${esc(ring.ring_id)} (${esc(ring.topology)})</strong> theo định dạng chuẩn Cục Phòng chống rửa tiền / SIMO:</p>
        <div class="model-kv-list" style="background:var(--surface);border:1px solid var(--neutral-90);border-radius:8px;padding:12px;">
          <div class="model-kv"><span class="k">Lô đối soát</span><span class="v">${esc(state.data.batch_id)}</span></div>
          <div class="model-kv"><span class="k">Mô hình đang chạy</span><span class="v teal">${esc(modelLabel)}</span></div>
          <div class="model-kv"><span class="k">Số tài khoản / Giao dịch</span><span class="v">${ring.account_count} TK / ${ring.tx_count} GD${ring.context_tx_count ? ` (+${ring.context_tx_count} sao kê)` : ""}</span></div>
          <div class="model-kv"><span class="k">Tổng giá trị nghi vấn</span><span class="v" style="color:var(--danger)">${esc(fmtVndShort(ring.total_vnd))}</span></div>
          <div class="model-kv"><span class="k">Độ tin cậy đỉnh</span><span class="v">${ring.max_risk.toFixed(4)}</span></div>
        </div>
      `
      : "<p>Xuất báo cáo tổng hợp toàn bộ các cụm cảnh báo trong lô EOD hiện tại.</p>";
    document.getElementById("str-dialog").showModal();
  }

  function renderStrList() {
    const list = state.data?.str_reports || [];
    const el = document.getElementById("str-list-container");
    if (!list.length) {
      el.innerHTML = `<div class="card"><div class="ring-meta">Chưa có hồ sơ STR nào được khởi tạo trong phiên này. Nhấn <strong>+ Tạo &amp; Tải hồ sơ STR mới</strong> để xuất báo cáo chuẩn SIMO.</div></div>`;
      return;
    }
    el.innerHTML = list
      .map(
        (r) => `
      <div class="card" style="flex-direction:row;align-items:center;">
        <div>
          <div class="mono" style="font-weight:600;color:var(--primary);">${esc(r.str_id)} · ${esc(r.ring_id)}</div>
          <div class="ring-meta">${esc(r.note)} · Tạo lúc ${esc(r.created_at)}</div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="status-pill mint"><span class="dot"></span><span>${esc(r.status)}</span></span>
          <a class="btn-secondary" href="/api/str-export?ring_id=${encodeURIComponent(r.ring_id)}&mode=F1" download style="text-decoration:none;">Tải JSON</a>
        </div>
      </div>`
      )
      .join("");
  }

  // ---------- Event Wiring ----------
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.id === "nav-eod-upload") {
          switchView("home");
          document.getElementById("eod-file-input").click();
          return;
        }
        switchView(btn.dataset.view);
      });
    });

    const dz = document.getElementById("eod-dropzone");
    const fileInput = document.getElementById("eod-file-input");
    fileInput.addEventListener("change", (e) => {
      if (e.target.files?.[0]) uploadCsvFile(e.target.files[0]);
      fileInput.value = "";
    });
    ["dragenter", "dragover"].forEach((ev) =>
      dz.addEventListener(ev, (e) => {
        e.preventDefault();
        dz.classList.add("dragover");
      })
    );
    ["dragleave", "drop"].forEach((ev) =>
      dz.addEventListener(ev, (e) => {
        e.preventDefault();
        dz.classList.remove("dragover");
      })
    );
    dz.addEventListener("drop", (e) => {
      const f = e.dataTransfer?.files?.[0];
      if (f) uploadCsvFile(f);
    });

    document.getElementById("btn-open-hero-graph").addEventListener("click", () => {
      state.activeRingId = state.data?.rings?.[0]?.ring_id;
      switchView("graph");
    });
    document.addEventListener("click", (e) => {
      const jump = e.target.closest("[data-jump]");
      if (jump) switchView(jump.dataset.jump);

      const openRingRow = e.target.closest("[data-open-ring]");
      if (openRingRow) {
        state.activeRingId = openRingRow.dataset.openRing;
        switchView("graph");
      }

      const selectRingBtn = e.target.closest("[data-select-ring]");
      if (selectRingBtn) renderCytoscape(selectRingBtn.dataset.selectRing);
    });

    document.getElementById("action-cards-container").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-rec-action]");
      if (!btn) return;
      const act = btn.dataset.recAction;
      const tgt = btn.dataset.recTarget;
      if (act === "freeze") {
        freezeRing(tgt);
      } else if (act === "filter_alerts") {
        state.stageFilter = tgt || "ALL";
        document.getElementById("filter-stage").value = state.stageFilter;
        switchView("alerts");
      } else if (act === "str") {
        openStrDialog(tgt);
      } else if (act === "jump_flow") {
        switchView("flow");
      } else if (act === "upload") {
        document.getElementById("eod-file-input").click();
      }
    });

    document.getElementById("filter-stage").addEventListener("change", (e) => {
      state.stageFilter = e.target.value;
      renderAlertsTable();
    });
    const searchInput = document.getElementById("global-search");
    searchInput.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      if (state.activeView === "home" && state.searchQuery.trim().length >= 2) {
        switchView("alerts");
      } else if (state.activeView === "alerts") {
        renderAlertsTable();
      } else if (state.activeView === "flow") {
        renderFlowTable();
      }
    });
    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInput.focus();
      }
    });

    document.getElementById("btn-graph-relayout").addEventListener("click", () => {
      if (state.cy) state.cy.relayout();
    });
    document.getElementById("btn-memgraph-sync").addEventListener("click", async () => {
      showToast("Đang đồng bộ đồ thị sang Memgraph (bolt://127.0.0.1:7687)...");
      const resp = await fetch("/api/memgraph/sync", { method: "POST" });
      const json = await resp.json();
      if (json.ok) {
        if (json.activity_log && state.data) {
          state.data.activity_log = json.activity_log;
          renderActivityFeed(json.activity_log);
        }
        showToast(`Đã đẩy ${json.synced_nodes} tài khoản & ${json.synced_edges} giao dịch vào Memgraph Lab!`);
      } else {
        showToast(json.error || "Chưa kết nối được Memgraph.");
        openMemgraphDialog();
      }
    });
    document.getElementById("btn-memgraph-lab").addEventListener("click", () => {
      openMemgraphDialog();
    });
    document.getElementById("mg-dialog-close").addEventListener("click", () => {
      document.getElementById("memgraph-dialog").close();
    });
    document.getElementById("mg-copy-import").addEventListener("click", async () => {
      if (!state.lastCypherImport) return;
      try {
        await navigator.clipboard.writeText(state.lastCypherImport);
        showToast("Đã copy toàn bộ Script Cypher vào clipboard!");
      } catch (_) {
        showToast("Không thể truy cập clipboard tự động.");
      }
    });
    document.getElementById("btn-graph-freeze").addEventListener("click", () => {
      freezeRing(state.activeRingId);
    });
    document.getElementById("btn-graph-str").addEventListener("click", () => {
      openStrDialog(state.activeRingId);
    });
    document.getElementById("btn-export-str-alerts").addEventListener("click", () => {
      openStrDialog(state.data?.rings?.[0]?.ring_id);
    });
    document.getElementById("btn-new-str-page").addEventListener("click", () => {
      openStrDialog(state.data?.rings?.[0]?.ring_id);
    });

    const dlg = document.getElementById("str-dialog");
    const strConfirmBtn = document.getElementById("str-dialog-confirm");
    document.getElementById("str-dialog-close").addEventListener("click", () => dlg.close());
    document.getElementById("str-dialog-cancel").addEventListener("click", () => dlg.close());
    strConfirmBtn.addEventListener("click", async () => {
      const rid = state.pendingStrRingId;
      const origLabel = strConfirmBtn.textContent;
      strConfirmBtn.disabled = true;
      strConfirmBtn.textContent = "Đang xuất hồ sơ...";
      try {
        const resp = await fetch("/api/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ring_id: rid || "BATCH", action: "str" }),
        });
        if (resp.ok) {
          const json = await resp.json();
          if (json.ok && state.data) {
            state.data.str_reports = json.str_reports;
            state.data.activity_log = json.activity_log;
            renderAll();
          }
        }

        // Reliable Blob download (works even after async fetch without losing user gesture)
        const expResp = await fetch(`/api/str-export?ring_id=${encodeURIComponent(rid)}&mode=F1`);
        if (!expResp.ok) throw new Error(`HTTP ${expResp.status}`);
        const blob = await expResp.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        const cleanName = (rid || state.data?.batch_id || "STR_REPORT").replace(/[^a-zA-Z0-9_-]/g, "");
        a.href = url;
        a.download = `STR_${cleanName}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);

        dlg.close();
        showToast(`Đã tạo và tải xuống hồ sơ STR_${cleanName}.json!`);
      } catch (err) {
        showToast("Không thể kết nối máy chủ để xuất STR — hãy thử tải lại trang (Ctrl + F5).");
      } finally {
        strConfirmBtn.disabled = false;
        strConfirmBtn.textContent = origLabel;
      }
    });
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e, d) => {
        const r = d.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      dlg.addEventListener("pointerdown", (e) => { pressedOutside = outside(e, dlg); });
      dlg.addEventListener("pointerup", (e) => { if (pressedOutside && outside(e, dlg)) dlg.close(); });
    }

    loadState();
  });
})();
