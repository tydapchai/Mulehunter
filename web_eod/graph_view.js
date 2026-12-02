/* MuleHunter EOD — Official AntV G6 v5 Interactive AML Graph Engine
 * Uses window.G6.Graph with HTML Bank-Card Nodes, Dagre/Concentric/D3-Force layouts,
 * Minimap + Grid-Line plugins, Hover-Activate 1-hop highlighting, and EOD Time-Playback.
 */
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

  class AntVG6FlowInstance {
    constructor(container, { onSelectNode, onSelectEdge, onSelectOverview, onToggleContext }) {
      this.container = container;
      this.onSelectNode = onSelectNode;
      this.onSelectEdge = onSelectEdge;
      this.onSelectOverview = onSelectOverview;
      this.onToggleContext = onToggleContext;

      this.ring = null;
      this.layoutMode = "antv-dagre"; // "antv-dagre" | "concentric" | "d3-force"
      this.showContext = false;
      this.graph = null;
      this.visibleEdgeCount = 9999;
      this.playTimer = null;
      this._buildSeq = 0;

      this._buildShell();
    }

    _getActiveEdges() {
      if (!this.ring) return [];
      const base = this.ring.edges || [];
      if (!this.showContext) return base;
      const ctx = this.ring.context_edges || [];
      return [...base, ...ctx].sort((a, b) => (a.ts || 0) - (b.ts || 0));
    }

    _getActiveNodes() {
      if (!this.ring) return [];
      const base = this.ring.nodes || [];
      if (!this.showContext) return base;
      const ctx = this.ring.context_nodes || [];
      // Recalculate in/out degrees across active edges so hub degree reflects full 1-hop context
      const activeEdges = this._getActiveEdges();
      const inD = new Map();
      const outD = new Map();
      activeEdges.forEach((e) => {
        outD.set(e.source, (outD.get(e.source) || 0) + 1);
        inD.set(e.target, (inD.get(e.target) || 0) + 1);
      });
      return [...base, ...ctx].map((n) => ({
        ...n,
        in_deg: inD.get(n.id) ?? n.in_deg ?? 0,
        out_deg: outD.get(n.id) ?? n.out_deg ?? 0,
      }));
    }

    _updateContextBtn() {
      if (!this.ctxBtn) return;
      const ctxCnt = this.ring?.context_edges?.length || 0;
      if (ctxCnt === 0) {
        this.ctxBtn.style.display = "none";
        return;
      }
      this.ctxBtn.style.display = "inline-flex";
      this.ctxBtn.classList.toggle("active", this.showContext);
      this.ctxBtn.textContent = this.showContext
        ? `✓ Đang hiện sao kê (+${ctxCnt} GD)`
        : `+ Mở rộng sao kê (+${ctxCnt} GD)`;
    }

    _buildShell() {
      this.container.innerHTML = `
        <div class="fg-root">
          <div class="g6-mount" id="g6-mount"></div>

          <!-- Top-left Layout Switcher + 1-Hop Historical Statement Context Toggle -->
          <div class="fg-float-tl">
            <div class="fg-seg" role="group" aria-label="Bố cục đồ thị">
              <button type="button" class="fg-seg-btn active" data-g6-layout="antv-dagre">Dagre Trái → Phải</button>
              <button type="button" class="fg-seg-btn" data-g6-layout="concentric">Đồng tâm Hub</button>
              <button type="button" class="fg-seg-btn" data-g6-layout="d3-force">Lực đồ thị</button>
            </div>
            <button type="button" class="fg-ctx-btn" id="fg-ctx-toggle" style="display:none;" title="Hiện thêm các giao dịch sao kê nối trực tiếp (+1 hop) với tài khoản tâm ổ để điều tra viên đối chiếu toàn bộ dòng tiền">+ Mở rộng sao kê</button>
          </div>

          <!-- Bottom-left Playback Scrubber -->
          <div class="fg-float-bl">
            <button type="button" class="fg-icon-btn" id="fg-play-btn" title="Tua từng giao dịch theo thời gian">▶ Tua dòng tiền</button>
            <input type="range" id="fg-time-slider" min="1" max="1" value="1" class="fg-slider" aria-label="Tiến trình giao dịch" />
            <span class="mono fg-time-readout" id="fg-time-readout">0 / 0</span>
          </div>

          <!-- Bottom-right Zoom Controls (positioned left of G6 Minimap) -->
          <div class="fg-float-br g6-zoom-bar">
            <button type="button" class="fg-zoom-btn" id="fg-zoom-out" aria-label="Thu nhỏ">−</button>
            <span class="mono fg-zoom-val" id="fg-zoom-val">100%</span>
            <button type="button" class="fg-zoom-btn" id="fg-zoom-in" aria-label="Phóng to">+</button>
            <button type="button" class="fg-zoom-btn fg-fit-btn" id="fg-zoom-fit" title="Căn vừa khung">Fit</button>
          </div>
        </div>
      `;

      this.mountEl = this.container.querySelector("#g6-mount");
      this.ctxBtn = this.container.querySelector("#fg-ctx-toggle");
      this.slider = this.container.querySelector("#fg-time-slider");
      this.readout = this.container.querySelector("#fg-time-readout");
      this.playBtn = this.container.querySelector("#fg-play-btn");
      this.zoomVal = this.container.querySelector("#fg-zoom-val");

      this.ctxBtn.addEventListener("click", () => {
        this._stopPlay();
        this.showContext = !this.showContext;
        this.visibleEdgeCount = this._getActiveEdges().length;
        this._updateContextBtn();
        this._updatePlaybackUI();
        this.onToggleContext?.(this.showContext, this.ring, this._getActiveNodes().length, this._getActiveEdges().length);
        this._rebuildGraph();
      });

      this.container.querySelectorAll("[data-g6-layout]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.layoutMode = btn.dataset.g6Layout;
          this.container.querySelectorAll("[data-g6-layout]").forEach((b) =>
            b.classList.toggle("active", b.dataset.g6Layout === this.layoutMode)
          );
          this._rebuildGraph();
        });
      });

      this.container.querySelector("#fg-zoom-in").addEventListener("click", async () => {
        if (!this.graph) return;
        const z = Math.min(2.2, (this.graph.getZoom() || 1) * 1.2);
        await this.graph.zoomTo(z, { duration: 150 });
        this._syncZoomLabel();
      });
      this.container.querySelector("#fg-zoom-out").addEventListener("click", async () => {
        if (!this.graph) return;
        const z = Math.max(0.25, (this.graph.getZoom() || 1) / 1.2);
        await this.graph.zoomTo(z, { duration: 150 });
        this._syncZoomLabel();
      });
      this.container.querySelector("#fg-zoom-fit").addEventListener("click", async () => {
        if (!this.graph) return;
        await this.graph.fitView({ padding: [56, 40, 66, 40] }, { duration: 180 });
        this._syncZoomLabel();
      });

      this.slider.addEventListener("input", () => {
        this._stopPlay();
        this.visibleEdgeCount = Number(this.slider.value);
        this._updatePlaybackUI();
        this._applyTimeVisibility();
      });

      this.playBtn.addEventListener("click", () => {
        if (this.playTimer) {
          this._stopPlay();
          return;
        }
        const activeEdges = this._getActiveEdges();
        if (!this.ring || !activeEdges.length) return;
        const total = activeEdges.length;
        if (this.visibleEdgeCount >= total) this.visibleEdgeCount = 1;
        this.playBtn.textContent = "⏸ Dừng";
        this._updatePlaybackUI();
        this._applyTimeVisibility();
        this.playTimer = setInterval(() => {
          if (this.visibleEdgeCount >= total) {
            this._stopPlay();
            return;
          }
          this.visibleEdgeCount += 1;
          this._updatePlaybackUI();
          this._applyTimeVisibility();
        }, 500);
      });
    }

    _syncZoomLabel() {
      if (!this.graph || !this.zoomVal) return;
      const z = this.graph.getZoom();
      this.zoomVal.textContent = `${Math.round((z || 1) * 100)}%`;
    }

    _stopPlay() {
      if (this.playTimer) {
        clearInterval(this.playTimer);
        this.playTimer = null;
      }
      if (this.playBtn) this.playBtn.textContent = "▶ Tua dòng tiền";
    }

    _updatePlaybackUI() {
      const activeEdges = this._getActiveEdges();
      const total = activeEdges.length;
      const cur = Math.min(this.visibleEdgeCount, total);
      this.slider.max = String(Math.max(1, total));
      this.slider.value = String(Math.max(1, cur));
      const ts = total > 0 && cur > 0 ? (activeEdges[cur - 1].timestamp || "").split(" ")[1] || "" : "";
      this.readout.textContent = `${cur}/${total}${ts ? " · " + ts : ""}`;
    }

    _buildG6Data() {
      const ring = this.ring;
      if (!ring) return { nodes: [], edges: [] };

      const activeNodes = this._getActiveNodes();
      const activeEdges = this._getActiveEdges();

      const nodes = activeNodes.map((n) => ({
        id: n.id,
        data: {
          ...n,
          degree: (n.in_deg || 0) + (n.out_deg || 0),
        },
      }));

      // Deduplicate parallel edges slightly by adding unique id & curveOffset
      const pairCount = new Map();
      activeEdges.forEach((e) => {
        const k = `${e.source}__${e.target}`;
        pairCount.set(k, (pairCount.get(k) || 0) + 1);
      });
      const pairSeen = new Map();

      const edges = activeEdges.map((e, idx) => {
        const k = `${e.source}__${e.target}`;
        const cur = pairSeen.get(k) || 0;
        pairSeen.set(k, cur + 1);
        const tot = pairCount.get(k) || 1;
        return {
          id: e.id || `edge-${idx}`,
          source: e.source,
          target: e.target,
          data: {
            ...e,
            orderIdx: idx,
            curveOffset: (cur - (tot - 1) / 2) * 28,
            shortAmt: fmtVnd(e.amount_vnd),
          },
        };
      });

      return { nodes, edges };
    }

    _getLayoutConfig() {
      if (this.layoutMode === "concentric") {
        return {
          type: "concentric",
          preventOverlap: true,
          nodeSize: [164, 58],
          minNodeSpacing: 22,
          sortBy: "degree",
          equidistant: false,
        };
      }
      if (this.layoutMode === "d3-force") {
        return {
          type: "d3-force",
          preventOverlap: true,
          collide: { radius: 88, strength: 0.9 },
          manyBody: { strength: -420 },
          link: { distance: 185 },
        };
      }
      // Compact AntV Dagre Left -> Right flow (tight vertical nodesep so 31-node rings fit crisp & big!)
      return {
        type: "antv-dagre",
        rankdir: "LR",
        align: "UL",
        nodesep: 10,
        ranksep: 66,
        controlPoints: true,
      };
    }

    async _rebuildGraph() {
      if (!this.ring || !window.G6) return;
      const mySeq = ++this._buildSeq;
      if (this.graph) {
        const oldGraph = this.graph;
        this.graph = null;
        try { await oldGraph.destroy(); } catch (_) {}
      }
      if (mySeq !== this._buildSeq) return;
      this.mountEl.innerHTML = "";

      const rect = this.mountEl.getBoundingClientRect();
      const width = Math.max(520, Math.floor(rect.width || 680));
      const height = Math.max(520, Math.floor(rect.height || 560));

      const data = this._buildG6Data();
      const isHorizontal = this.layoutMode === "antv-dagre";

      const graph = new window.G6.Graph({
        container: this.mountEl,
        width,
        height,
        autoFit: {
          type: "view",
          options: { when: "always", direction: "both" },
          animation: false,
        },
        padding: [52, 28, 56, 28],
        data,
        node: {
          type: "html",
          style: {
            size: [158, 54],
            dx: -79,
            dy: -27,
            innerHTML: (d) => {
              const nd = d.data || {};
              const bs = getBankStyle(nd.bank);
              const isHigh = !nd.is_context && Number(nd.risk || 0) >= 0.50;
              const isCtx = Boolean(nd.is_context);
              const acc = String(nd.account || "");
              const shortAcc = acc.length > 9 ? `${acc.slice(0, 4)}…${acc.slice(-3)}` : acc;
              const riskCls = isCtx ? "low" : isHigh ? "high" : "mid";
              return `
                <div class="g6-card ${isHigh ? "is-high" : ""} ${isCtx ? "is-context" : ""}">
                  <div class="g6-card-top">
                    <span class="fg-bank-pill" style="background:${bs.bg};color:${bs.fg};">
                      <i style="background:${bs.dot}"></i>${esc(nd.bank)}
                    </span>
                    <span class="fg-risk-pill ${riskCls} mono">${Number(nd.risk || 0).toFixed(2)}</span>
                  </div>
                  <div class="g6-card-foot">
                    <span class="g6-card-acc mono">${esc(shortAcc)}</span>
                    <span class="mono">↓${nd.in_deg || 0} ↑${nd.out_deg || 0}</span>
                  </div>
                </div>
              `;
            },
          },
          state: {
            active: { opacity: 1 },
            selected: { opacity: 1 },
            inactive: { opacity: 0.24 },
          },
        },
        edge: {
          type: isHorizontal ? "cubic-horizontal" : "quadratic",
          style: {
            stroke: (d) => {
              const st = d.data?.stage;
              if (d.data?.is_context) return "#94A3B8";
              if (st === "Phát hiện trực tiếp") return "#00685F";
              if (st === "Truy ngược lịch sử") return "#4F46E5";
              return "#D97706";
            },
            lineWidth: (d) => {
              if (d.data?.is_context) return 1.5;
              return d.data?.stage === "Phát hiện trực tiếp" ? 2.2 : 1.85;
            },
            lineDash: (d) => {
              if (d.data?.is_context) return [3, 4];
              if (d.data?.stage === "Phát hiện trực tiếp") return undefined;
              if (d.data?.stage === "Truy ngược lịch sử") return [5, 3];
              return [6, 4];
            },
            curveOffset: (d) => d.data?.curveOffset || 0,
            endArrow: true,
            endArrowType: "triangle",
            endArrowSize: 7,
            opacity: (d) => (d.data?.is_context ? 0.78 : 0.88),
            labelText: (d) => (data.edges.length <= 16 ? d.data?.shortAmt || "" : ""),
            labelFontSize: 10,
            labelFontFamily: "Spline Sans Mono, monospace",
            labelFill: "#181C1C",
            labelBackground: true,
            labelBackgroundFill: "#FFFFFF",
            labelBackgroundStroke: "#DFE3E1",
            labelBackgroundRadius: 6,
            labelPadding: [2, 5],
          },
          state: {
            active: {
              stroke: "#BF0715",
              lineWidth: 3,
              opacity: 1,
              labelText: (d) => d.data?.shortAmt || "",
              labelBackgroundStroke: "#BF0715",
            },
            selected: {
              stroke: "#BF0715",
              lineWidth: 3.2,
              opacity: 1,
              labelText: (d) => d.data?.shortAmt || "",
              labelFill: "#FFFFFF",
              labelBackgroundFill: "#BF0715",
              labelBackgroundStroke: "#BF0715",
            },
            inactive: { opacity: 0.14 },
          },
        },
        layout: this._getLayoutConfig(),
        behaviors: [
          "drag-canvas",
          "zoom-canvas",
          "drag-element",
          {
            type: "hover-activate",
            degree: 1,
            state: "active",
            inactiveState: "inactive",
          },
          {
            type: "click-select",
            degree: 1,
            state: "selected",
            neighborState: "active",
            unselectedState: "inactive",
          },
        ],
        plugins: [
          {
            type: "grid-line",
            size: 24,
            stroke: "#EEF2F0",
            border: false,
          },
          {
            type: "minimap",
            size: [132, 82],
            position: "right-top",
            padding: 6,
          },
        ],
      });

      this.graph = graph;

      graph.on("node:click", (evt) => {
        const id = evt.target?.id;
        const node = this._getActiveNodes().find((x) => x.id === id);
        if (node) this.onSelectNode?.(node, this.ring);
      });

      graph.on("edge:click", (evt) => {
        const id = evt.target?.id;
        const edge = this._getActiveEdges().find((x) => x.id === id);
        if (edge) this.onSelectEdge?.(edge, this.ring);
      });

      graph.on("canvas:click", () => {
        this.onSelectOverview?.(this.ring);
      });

      graph.on("aftertransform", () => {
        if (this.graph === graph) this._syncZoomLabel();
      });

      try {
        await graph.render();
      } catch (_) {
        return;
      }
      if (mySeq !== this._buildSeq || this.graph !== graph) {
        try { await graph.destroy(); } catch (_) {}
        return;
      }
      this._syncZoomLabel();
      await this._applyTimeVisibility();
    }

    async _applyTimeVisibility() {
      if (!this.graph || !this.ring) return;
      const activeEdges = this._getActiveEdges();
      const activeNodes = this._getActiveNodes();
      const total = activeEdges.length;
      const limit = Math.min(this.visibleEdgeCount, total);
      const visibleEdges = new Set();
      const visibleNodes = new Set();

      activeEdges.forEach((e, idx) => {
        if (idx < limit) {
          visibleEdges.add(e.id);
          visibleNodes.add(e.source);
          visibleNodes.add(e.target);
        }
      });

      const showIds = [];
      const hideIds = [];
      activeEdges.forEach((e) => {
        if (visibleEdges.has(e.id)) showIds.push(e.id);
        else hideIds.push(e.id);
      });
      activeNodes.forEach((n) => {
        if (limit === total || visibleNodes.has(n.id)) showIds.push(n.id);
        else hideIds.push(n.id);
      });

      try {
        if (showIds.length) await this.graph.showElement(showIds, false);
        if (hideIds.length) await this.graph.hideElement(hideIds, false);
      } catch (_) {}
    }

    setRing(ring) {
      this._stopPlay();
      this.ring = ring;
      this.showContext = false;
      this.visibleEdgeCount = this._getActiveEdges().length;
      this._updateContextBtn();
      this._updatePlaybackUI();
      this._rebuildGraph();
    }

    relayout() {
      this._rebuildGraph();
    }

    destroy() {
      this._stopPlay();
      if (this.graph) {
        try { this.graph.destroy(); } catch (_) {}
        this.graph = null;
      }
    }
  }

  return {
    create: (container, callbacks) => new AntVG6FlowInstance(container, callbacks),
  };
})();
