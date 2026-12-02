/* MuleHunter EOD — High-Craft Interactive AML Flow Graph (Card-Nodes + Layered DAG / Radial + Path Highlight + Playback) */
window.MuleFlowGraph = (() => {
  const BANK_COLORS = {
    MoMo: { bg: "#FCE7F3", fg: "#A50064", dot: "#D82D8B" },
    VCB: { bg: "#DCFCE7", fg: "#15803D", dot: "#16A34A" },
    TCB: { bg: "#FEE2E2", fg: "#B91C1C", dot: "#DC2626" },
    MB: { bg: "#DBEAFE", fg: "#1D4ED8", dot: "#2563EB" },
    BIDV: { bg: "#E0F2FE", fg: "#0369A1", dot: "#0284C7" },
    ACB: { bg: "#E0E7FF", fg: "#3730A3", dot: "#4F46E5" },
    VPB: { bg: "#D1FAE5", fg: "#047857", dot: "#059669" },
    TPB: { bg: "#F3E8FF", fg: "#6D28D9", dot: "#7C3AED" },
  };

  const getBankStyle = (bank) =>
    BANK_COLORS[bank] || { bg: "#EBEFED", fg: "#3E4947", dot: "#00685F" };

  const fmtVnd = (v) => {
    const val = Number(v || 0);
    if (val >= 1e9) return `${(val / 1e9).toFixed(2).replace(".", ",")} tỷ`;
    if (val >= 1e6) return `${(val / 1e6).toFixed(1).replace(".", ",")} tr`;
    return `${Math.round(val).toLocaleString("vi-VN")} đ`;
  };

  const esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");

  class FlowGraphInstance {
    constructor(container, { onSelectNode, onSelectEdge, onSelectOverview }) {
      this.container = container;
      this.onSelectNode = onSelectNode;
      this.onSelectEdge = onSelectEdge;
      this.onSelectOverview = onSelectOverview;

      this.ring = null;
      this.layoutMode = "layered"; // "layered" | "radial"
      this.scale = 1;
      this.tx = 40;
      this.ty = 36;
      this.positions = new Map();
      this.selectedNodeId = null;
      this.selectedEdgeId = null;
      this.hoveredNodeId = null;
      this.visibleEdgeCount = 9999;
      this.playTimer = null;

      this.isPanning = false;
      this.panStart = { x: 0, y: 0, tx: 0, ty: 0 };
      this.dragNode = null;

      this._buildShell();
      this._bindViewportEvents();
    }

    _buildShell() {
      this.container.innerHTML = `
        <div class="fg-root">
          <div class="fg-stage" id="fg-stage">
            <div class="fg-world" id="fg-world">
              <svg class="fg-svg" id="fg-svg" xmlns="http://www.w3.org/2000/svg"></svg>
              <div class="fg-nodes" id="fg-nodes"></div>
            </div>
          </div>

          <!-- Top-left Floating Layout & Legend Pill -->
          <div class="fg-float-tl">
            <div class="fg-seg" role="group" aria-label="Kiểu bố cục đồ thị">
              <button type="button" class="fg-seg-btn active" data-fg-layout="layered">Luồng Trái → Phải</button>
              <button type="button" class="fg-seg-btn" data-fg-layout="radial">Mạng lưới Hub</button>
            </div>
          </div>

          <!-- Bottom-left Playback Scrubber -->
          <div class="fg-float-bl">
            <button type="button" class="fg-icon-btn" id="fg-play-btn" title="Tua từng giao dịch theo thời gian">▶ Tua dòng tiền</button>
            <input type="range" id="fg-time-slider" min="1" max="1" value="1" class="fg-slider" aria-label="Tiến trình giao dịch" />
            <span class="mono fg-time-readout" id="fg-time-readout">0 / 0</span>
          </div>

          <!-- Bottom-right Zoom Controls -->
          <div class="fg-float-br">
            <button type="button" class="fg-zoom-btn" id="fg-zoom-out" aria-label="Thu nhỏ">−</button>
            <span class="mono fg-zoom-val" id="fg-zoom-val">100%</span>
            <button type="button" class="fg-zoom-btn" id="fg-zoom-in" aria-label="Phóng to">+</button>
            <button type="button" class="fg-zoom-btn fg-fit-btn" id="fg-zoom-fit" title="Căn vừa khung">Fit</button>
          </div>
        </div>
      `;

      this.stage = this.container.querySelector("#fg-stage");
      this.world = this.container.querySelector("#fg-world");
      this.svg = this.container.querySelector("#fg-svg");
      this.nodesLayer = this.container.querySelector("#fg-nodes");
      this.slider = this.container.querySelector("#fg-time-slider");
      this.readout = this.container.querySelector("#fg-time-readout");
      this.playBtn = this.container.querySelector("#fg-play-btn");
      this.zoomVal = this.container.querySelector("#fg-zoom-val");

      this.container.querySelectorAll("[data-fg-layout]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.layoutMode = btn.dataset.fgLayout;
          this.container.querySelectorAll("[data-fg-layout]").forEach((b) =>
            b.classList.toggle("active", b.dataset.fgLayout === this.layoutMode)
          );
          this._computeLayout();
          this._render();
          this.fitToView();
        });
      });

      this.container.querySelector("#fg-zoom-in").addEventListener("click", () => this.zoomBy(1.18));
      this.container.querySelector("#fg-zoom-out").addEventListener("click", () => this.zoomBy(1 / 1.18));
      this.container.querySelector("#fg-zoom-fit").addEventListener("click", () => this.fitToView());

      this.slider.addEventListener("input", () => {
        this._stopPlay();
        this.visibleEdgeCount = Number(this.slider.value);
        this._updatePlaybackUI();
        this._render();
      });

      this.playBtn.addEventListener("click", () => {
        if (this.playTimer) {
          this._stopPlay();
          return;
        }
        if (!this.ring || !this.ring.edges.length) return;
        const total = this.ring.edges.length;
        if (this.visibleEdgeCount >= total) this.visibleEdgeCount = 1;
        this.playBtn.textContent = "⏸ Dừng";
        this._updatePlaybackUI();
        this._render();
        this.playTimer = setInterval(() => {
          if (this.visibleEdgeCount >= total) {
            this._stopPlay();
            return;
          }
          this.visibleEdgeCount += 1;
          this._updatePlaybackUI();
          this._render();
        }, 550);
      });
    }

    _stopPlay() {
      if (this.playTimer) {
        clearInterval(this.playTimer);
        this.playTimer = null;
      }
      if (this.playBtn) this.playBtn.textContent = "▶ Tua dòng tiền";
    }

    _updatePlaybackUI() {
      const total = this.ring?.edges?.length || 0;
      const cur = Math.min(this.visibleEdgeCount, total);
      this.slider.max = String(Math.max(1, total));
      this.slider.value = String(Math.max(1, cur));
      const ts = total > 0 && cur > 0 ? this.ring.edges[cur - 1].timestamp.split(" ")[1] || "" : "";
      this.readout.textContent = `${cur}/${total}${ts ? " · " + ts : ""}`;
    }

    _bindViewportEvents() {
      this.stage.addEventListener("wheel", (e) => {
        e.preventDefault();
        const rect = this.stage.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
        this.zoomAt(factor, cx, cy);
      }, { passive: false });

      this.stage.addEventListener("pointerdown", (e) => {
        if (e.target.closest(".fg-node") || e.target.closest(".fg-edge-hit")) return;
        this.isPanning = true;
        this.stage.classList.add("panning");
        this.panStart = { x: e.clientX, y: e.clientY, tx: this.tx, ty: this.ty };
        if (this.selectedNodeId || this.selectedEdgeId) {
          this.selectedNodeId = null;
          this.selectedEdgeId = null;
          this._render();
          this.onSelectOverview?.(this.ring);
        }
      });

      window.addEventListener("pointermove", (e) => {
        if (this.dragNode) {
          const dx = (e.clientX - this.dragNode.startX) / this.scale;
          const dy = (e.clientY - this.dragNode.startY) / this.scale;
          this.positions.set(this.dragNode.id, {
            x: this.dragNode.origX + dx,
            y: this.dragNode.origY + dy,
          });
          this._render();
          return;
        }
        if (!this.isPanning) return;
        this.tx = this.panStart.tx + (e.clientX - this.panStart.x);
        this.ty = this.panStart.ty + (e.clientY - this.panStart.y);
        this._applyTransform();
      });

      window.addEventListener("pointerup", () => {
        this.isPanning = false;
        this.dragNode = null;
        this.stage?.classList.remove("panning");
      });
    }

    setRing(ring) {
      this._stopPlay();
      this.ring = ring;
      this.selectedNodeId = null;
      this.selectedEdgeId = null;
      this.hoveredNodeId = null;
      this.visibleEdgeCount = ring?.edges?.length || 0;
      this._updatePlaybackUI();
      this._computeLayout();
      this._render();
      requestAnimationFrame(() => this.fitToView());
    }

    _computeLayout() {
      this.positions.clear();
      if (!this.ring || !this.ring.nodes?.length) return;
      const nodes = this.ring.nodes;
      const edges = this.ring.edges;
      const NODE_W = 196;
      const NODE_H = 74;

      if (this.layoutMode === "radial") {
        // Put highest-degree Hub(s) in the center, others on clean concentric rings
        const sorted = [...nodes].sort((a, b) => (b.in_deg + b.out_deg) - (a.in_deg + a.out_deg));
        const hubCount = sorted.length >= 8 ? Math.min(2, sorted.filter((n) => n.in_deg + n.out_deg >= 3).length || 1) : 1;
        const hubs = sorted.slice(0, hubCount);
        const outer = sorted.slice(hubCount);

        hubs.forEach((h, i) => {
          const offset = hubs.length === 1 ? 0 : (i === 0 ? -130 : 130);
          this.positions.set(h.id, { x: offset, y: 0 });
        });

        const ring1Cap = Math.min(outer.length, 10);
        const r1 = Math.max(260, ring1Cap * 38);
        outer.slice(0, ring1Cap).forEach((n, i) => {
          const ang = (2 * Math.PI * i) / Math.max(1, ring1Cap) - Math.PI / 2;
          this.positions.set(n.id, { x: Math.cos(ang) * r1, y: Math.sin(ang) * r1 * 0.72 });
        });

        const rest = outer.slice(ring1Cap);
        if (rest.length) {
          const r2 = r1 + 250;
          rest.forEach((n, i) => {
            const ang = (2 * Math.PI * i) / rest.length - Math.PI / 2 + 0.15;
            this.positions.set(n.id, { x: Math.cos(ang) * r2, y: Math.sin(ang) * r2 * 0.72 });
          });
        }
        return;
      }

      // Layered Left -> Right Flow Columns (Source -> Mule Hubs -> Collectors)
      // Guarantee ZERO overlap with clean column & row coordinates
      const colOf = new Map();
      nodes.forEach((n) => {
        if (n.in_deg === 0 && n.out_deg > 0) colOf.set(n.id, 0);
        else if (n.in_deg > 0 && n.out_deg > 0) colOf.set(n.id, 1);
        else colOf.set(n.id, 2);
      });

      // Refine intermediate hubs into col 1 vs col 2 if chains exist
      for (let pass = 0; pass < 3; pass++) {
        edges.forEach((e) => {
          const cs = colOf.get(e.source) ?? 0;
          const ct = colOf.get(e.target) ?? 2;
          if (ct <= cs && ct < 3) {
            colOf.set(e.target, Math.min(3, cs + 1));
          }
        });
      }

      const buckets = new Map();
      nodes.forEach((n) => {
        const c = colOf.get(n.id) ?? 1;
        if (!buckets.has(c)) buckets.set(c, []);
        buckets.get(c).push(n);
      });

      // Sort nodes inside each column by risk & degree for tidy visual balance
      const cols = [...buckets.keys()].sort((a, b) => a - b);
      const COL_GAP = NODE_W + 130;
      const ROW_GAP = NODE_H + 26;

      // If a single column has > 8 nodes, wrap cleanly into 2 tidy sub-columns
      let xCursor = 0;
      cols.forEach((c) => {
        const list = buckets.get(c).sort((a, b) => (b.in_deg + b.out_deg) - (a.in_deg + a.out_deg) || b.risk - a.risk);
        const maxPerCol = 8;
        const subCols = Math.ceil(list.length / maxPerCol);
        for (let sc = 0; sc < subCols; sc++) {
          const slice = list.slice(sc * maxPerCol, (sc + 1) * maxPerCol);
          const totalH = (slice.length - 1) * ROW_GAP;
          slice.forEach((n, idx) => {
            this.positions.set(n.id, {
              x: xCursor + sc * (NODE_W + 52),
              y: idx * ROW_GAP - totalH / 2,
            });
          });
        }
        xCursor += (subCols - 1) * (NODE_W + 52) + COL_GAP;
      });
    }

    _applyTransform() {
      this.world.style.transform = `translate(${this.tx}px, ${this.ty}px) scale(${this.scale})`;
      this.zoomVal.textContent = `${Math.round(this.scale * 100)}%`;
    }

    zoomBy(factor) {
      const rect = this.stage.getBoundingClientRect();
      this.zoomAt(factor, rect.width / 2, rect.height / 2);
    }

    zoomAt(factor, cx, cy) {
      const next = Math.max(0.28, Math.min(2.0, this.scale * factor));
      const ratio = next / this.scale;
      this.tx = cx - (cx - this.tx) * ratio;
      this.ty = cy - (cy - this.ty) * ratio;
      this.scale = next;
      this._applyTransform();
    }

    fitToView() {
      if (!this.positions.size) return;
      const rect = this.stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of this.positions.values()) {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x + 196);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y + 74);
      }
      const pad = 54;
      const bw = Math.max(200, maxX - minX);
      const bh = Math.max(120, maxY - minY);
      const scale = Math.min(1.05, Math.min((rect.width - pad * 2) / bw, (rect.height - pad * 2) / bh));
      this.scale = Math.max(0.32, scale);
      this.tx = (rect.width - bw * this.scale) / 2 - minX * this.scale;
      this.ty = (rect.height - bh * this.scale) / 2 - minY * this.scale;
      this._applyTransform();
    }

    _render() {
      if (!this.ring) return;
      const NODE_W = 196;
      const NODE_H = 74;
      const activeEdges = this.ring.edges.slice(0, this.visibleEdgeCount);

      // Compute connected highlight sets for focus mode
      const focusNode = this.selectedNodeId || this.hoveredNodeId;
      const connectedNodes = new Set();
      const connectedEdges = new Set();
      if (focusNode) {
        connectedNodes.add(focusNode);
        activeEdges.forEach((e) => {
          if (e.source === focusNode || e.target === focusNode) {
            connectedNodes.add(e.source);
            connectedNodes.add(e.target);
            connectedEdges.add(e.id);
          }
        });
      } else if (this.selectedEdgeId) {
        const se = activeEdges.find((e) => e.id === this.selectedEdgeId);
        if (se) {
          connectedNodes.add(se.source);
          connectedNodes.add(se.target);
          connectedEdges.add(se.id);
        }
      }
      const hasFocus = Boolean(focusNode || this.selectedEdgeId);

      // Bounding box for SVG canvas
      let minX = -400, minY = -400, maxX = 1600, maxY = 1200;
      for (const p of this.positions.values()) {
        minX = Math.min(minX, p.x - 200);
        minY = Math.min(minY, p.y - 200);
        maxX = Math.max(maxX, p.x + 420);
        maxY = Math.max(maxY, p.y + 300);
      }
      const svgW = maxX - minX;
      const svgH = maxY - minY;
      this.svg.setAttribute("width", String(svgW));
      this.svg.setAttribute("height", String(svgH));
      this.svg.setAttribute("viewBox", `${minX} ${minY} ${svgW} ${svgH}`);
      this.svg.style.left = `${minX}px`;
      this.svg.style.top = `${minY}px`;

      // Draw smooth cubic Bézier curves + clean hover/selected amount pills
      const defs = `
        <defs>
          <marker id="fg-arrow-seed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#00685F" />
          </marker>
          <marker id="fg-arrow-v2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#D97706" />
          </marker>
          <marker id="fg-arrow-hot" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#BF0715" />
          </marker>
        </defs>
      `;

      // Group parallel edges between same pair so curves fan nicely
      const pairTotals = new Map();
      activeEdges.forEach((e) => {
        const key = `${e.source}__${e.target}`;
        pairTotals.set(key, (pairTotals.get(key) || 0) + 1);
      });
      const pairIdx = new Map();

      let edgePaths = "";
      let edgeLabels = "";

      activeEdges.forEach((e, idx) => {
        const ps = this.positions.get(e.source);
        const pt = this.positions.get(e.target);
        if (!ps || !pt) return;

        const key = `${e.source}__${e.target}`;
        const k = pairIdx.get(key) || 0;
        pairIdx.set(key, k + 1);
        const tot = pairTotals.get(key) || 1;
        const spread = (k - (tot - 1) / 2) * 28;

        // Smart anchor ports (left/right when horizontal, top/bottom when stacked)
        const dx = pt.x - ps.x;
        const dy = pt.y - ps.y;
        let x1, y1, x2, y2, cx1, cy1, cx2, cy2;
        if (Math.abs(dx) >= 80) {
          const right = dx > 0;
          x1 = right ? ps.x + NODE_W : ps.x;
          y1 = ps.y + NODE_H / 2;
          x2 = right ? pt.x - 4 : pt.x + NODE_W + 4;
          y2 = pt.y + NODE_H / 2;
          const bend = Math.max(55, Math.abs(x2 - x1) * 0.42);
          cx1 = right ? x1 + bend : x1 - bend;
          cy1 = y1 + spread;
          cx2 = right ? x2 - bend : x2 + bend;
          cy2 = y2 + spread;
        } else {
          const down = dy >= 0;
          x1 = ps.x + NODE_W / 2;
          y1 = down ? ps.y + NODE_H : ps.y;
          x2 = pt.x + NODE_W / 2;
          y2 = down ? pt.y - 4 : pt.y + NODE_H + 4;
          cx1 = x1 + 48 + spread;
          cy1 = (y1 + y2) / 2;
          cx2 = x2 + 48 + spread;
          cy2 = (y1 + y2) / 2;
        }

        const pathD = `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
        const isSeed = e.stage === "Seed V1";
        const isSel = e.id === this.selectedEdgeId;
        const isLatest = idx === activeEdges.length - 1 && this.playTimer;
        const isConn = !hasFocus || connectedEdges.has(e.id);
        const opacity = isSel || isLatest ? 1 : (isConn ? 0.85 : 0.14);
        const stroke = isSel || isLatest ? "#BF0715" : (isSeed ? "#00685F" : "#D97706");
        const marker = isSel || isLatest ? "url(#fg-arrow-hot)" : (isSeed ? "url(#fg-arrow-seed)" : "url(#fg-arrow-v2)");
        const dash = isSeed ? "" : 'stroke-dasharray="6 4"';
        const sw = isSel || isLatest ? 3 : (isSeed ? 2 : 1.8);

        edgePaths += `
          <path d="${pathD}" fill="none" stroke="transparent" stroke-width="14" class="fg-edge-hit" data-edge-id="${esc(e.id)}" style="cursor:pointer;" />
          <path d="${pathD}" fill="none" stroke="${stroke}" stroke-width="${sw}" ${dash} opacity="${opacity}" marker-end="${marker}" class="${isSel || isLatest ? "fg-flow-anim" : ""}" style="pointer-events:none;transition:opacity 140ms ease;" />
        `;

        // Only show pill labels when selected, focused, or sparse graph (<= 10 edges) so labels NEVER collide!
        if (isSel || isLatest || (hasFocus && connectedEdges.has(e.id)) || activeEdges.length <= 10) {
          const mx = 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2;
          const my = 0.125 * y1 + 0.375 * cy1 + 0.375 * cy2 + 0.125 * y2;
          const lbl = fmtVnd(e.amount_vnd);
          const pillW = Math.max(58, lbl.length * 6.8 + 14);
          edgeLabels += `
            <g class="fg-edge-hit" data-edge-id="${esc(e.id)}" style="cursor:pointer;">
              <rect x="${mx - pillW / 2}" y="${my - 10}" width="${pillW}" height="20" rx="10" fill="${isSel ? "#BF0715" : "#FFFFFF"}" stroke="${stroke}" stroke-width="1" />
              <text x="${mx}" y="${my + 3.5}" text-anchor="middle" font-family="Spline Sans Mono, monospace" font-size="10" font-weight="500" fill="${isSel ? "#FFFFFF" : "#181C1C"}">${esc(lbl)}</text>
            </g>
          `;
        }
      });

      this.svg.innerHTML = defs + edgePaths + edgeLabels;

      this.svg.querySelectorAll(".fg-edge-hit").forEach((el) => {
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          const eid = el.dataset.edgeId;
          const edge = this.ring.edges.find((x) => x.id === eid);
          if (!edge) return;
          this.selectedNodeId = null;
          this.selectedEdgeId = eid;
          this._render();
          this.onSelectEdge?.(edge, this.ring);
        });
      });

      // Render crisp HTML Card-Nodes
      const activeNodeIds = new Set();
      activeEdges.forEach((e) => {
        activeNodeIds.add(e.source);
        activeNodeIds.add(e.target);
      });

      this.nodesLayer.innerHTML = this.ring.nodes
        .map((n) => {
          const pos = this.positions.get(n.id) || { x: 0, y: 0 };
          const bs = getBankStyle(n.bank);
          const isHigh = n.risk >= 0.75;
          const isSel = n.id === this.selectedNodeId;
          const isDim = (hasFocus && !connectedNodes.has(n.id)) || (activeEdges.length > 0 && !activeNodeIds.has(n.id));
          const shortAcc = n.account.length > 10 ? `${n.account.slice(0, 4)}…${n.account.slice(-4)}` : n.account;
          return `
            <div class="fg-node ${isHigh ? "is-high" : ""} ${isSel ? "is-selected" : ""} ${isDim ? "is-dim" : ""}"
                 data-node-id="${esc(n.id)}"
                 style="left:${pos.x}px;top:${pos.y}px;">
              <div class="fg-node-top">
                <span class="fg-bank-pill" style="background:${bs.bg};color:${bs.fg};">
                  <i style="background:${bs.dot}"></i>${esc(n.bank)}
                </span>
                <span class="fg-risk-pill ${isHigh ? "high" : "mid"} mono">${n.risk.toFixed(2)}</span>
              </div>
              <div class="fg-node-acc mono" title="${esc(n.account)}">${esc(shortAcc)}</div>
              <div class="fg-node-foot">
                <span>${esc(n.role)}</span>
                <span class="mono">↓${n.in_deg} ↑${n.out_deg}</span>
              </div>
            </div>
          `;
        })
        .join("");

      this.nodesLayer.querySelectorAll(".fg-node").forEach((el) => {
        const nid = el.dataset.nodeId;
        el.addEventListener("pointerdown", (ev) => {
          ev.stopPropagation();
          const p = this.positions.get(nid) || { x: 0, y: 0 };
          this.dragNode = { id: nid, startX: ev.clientX, startY: ev.clientY, origX: p.x, origY: p.y, moved: false };
        });
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          const node = this.ring.nodes.find((x) => x.id === nid);
          if (!node) return;
          this.selectedEdgeId = null;
          this.selectedNodeId = this.selectedNodeId === nid ? null : nid;
          this._render();
          if (this.selectedNodeId) this.onSelectNode?.(node, this.ring);
          else this.onSelectOverview?.(this.ring);
        });
        el.addEventListener("mouseenter", () => {
          if (this.selectedNodeId || this.selectedEdgeId || this.dragNode) return;
          this.hoveredNodeId = nid;
          this._render();
        });
        el.addEventListener("mouseleave", () => {
          if (this.hoveredNodeId === nid) {
            this.hoveredNodeId = null;
            this._render();
          }
        });
      });

      this._applyTransform();
    }

    relayout() {
      this._computeLayout();
      this._render();
      this.fitToView();
    }

    destroy() {
      this._stopPlay();
    }
  }

  return {
    create: (container, callbacks) => new FlowGraphInstance(container, callbacks),
  };
})();
