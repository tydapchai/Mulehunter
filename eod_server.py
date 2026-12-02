"""
AML Copilot — MuleHunter Batch EOD Web Server (FastAPI).
Serves the Customer.io-inspired Figma UI + real XGBoost Batch EOD (60 features + Graph 2-Pass) API.
Run: python d:/Fintech/eod_server.py
"""
from __future__ import annotations

import json
import sys
from datetime import datetime
from pathlib import Path
from typing import Any

from urllib.parse import unquote
from fastapi import FastAPI, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import uvicorn

ROOT_DIR = Path(__file__).resolve().parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from eod_engine import BatchEODEngine
from memgraph_bridge import build_cypher_pack, get_memgraph_status, sync_rings_to_memgraph

WEB_DIR = ROOT_DIR / "web_eod"
SAMPLE_MOMO_CSV = ROOT_DIR / "data" / "samples" / "eod_log_momo_20261201.csv"
SAMPLE_IBM_CSV = ROOT_DIR / "data" / "samples" / "eod_log_ibm_test_real.csv"

app = FastAPI(title="AML Copilot — MuleHunter Batch EOD Workbench", version="2.5.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

engine = BatchEODEngine()

# In-memory active session state
STATE: dict[str, Any] = {
    "csv_text": "",
    "filename": "eod_log_momo_20261201.csv",
    "cache": {},
    "frozen_rings": [],
    "str_reports": [],
    "activity_log": [],
}


def _fmt_vnd(val: float) -> str:
    if val >= 1_000_000_000:
        return f"{val / 1_000_000_000:.2f} tỷ VNĐ".replace(".", ",")
    if val >= 1_000_000:
        return f"{val / 1_000_000:.1f} triệu VNĐ".replace(".", ",")
    return f"{int(val):,} VNĐ".replace(",", ".")


def _ensure_bootstrapped() -> None:
    if STATE["csv_text"]:
        return
    if SAMPLE_MOMO_CSV.exists():
        text = SAMPLE_MOMO_CSV.read_text(encoding="utf-8")
        STATE["csv_text"] = text
        STATE["filename"] = SAMPLE_MOMO_CSV.name
        res_f1 = engine.scan_csv_text(text, SAMPLE_MOMO_CSV.name, mode="F1")
        STATE["cache"]["F1"] = res_f1
        top_ring = res_f1["rings"][0] if res_f1["rings"] else None
        STATE["activity_log"] = [
            {
                "initials": "EO",
                "tone": "neutral",
                "actor": "Batch EOD",
                "text": "hoàn tất đối soát lô",
                "highlight": res_f1["batch_id"],
                "time": "Vừa xong",
            },
            {
                "initials": "MH",
                "tone": "mint",
                "actor": "MuleHunter AI",
                "text": "gắn cờ cụm",
                "highlight": (
                    f"{top_ring['ring_id']} ({top_ring['account_count']} tài khoản)"
                    if top_ring
                    else "#AML-804"
                ),
                "time": "2 phút trước",
            },
            {
                "initials": "G2",
                "tone": "mint",
                "actor": "Graph 2-Pass",
                "text": "mở rộng thêm",
                "highlight": f"+{res_f1['summary']['expanded_v2_count']} giao dịch kề",
                "time": "2 phút trước",
            },
            {
                "initials": "TH",
                "tone": "neutral",
                "actor": "Thu Hà",
                "text": "cập nhật ngưỡng",
                "highlight": "Chia nhỏ 400M",
                "time": "3 giờ trước",
            },
            {
                "initials": "DB",
                "tone": "neutral",
                "actor": "Core Sync",
                "text": "đồng bộ danh sách",
                "highlight": "SIMO & Sanction Q4",
                "time": "5 giờ trước",
            },
        ]


def _get_result(mode: str) -> dict[str, Any]:
    _ensure_bootstrapped()
    m = "F2" if str(mode).upper() == "F2" else "F1"
    if m not in STATE["cache"]:
        STATE["cache"][m] = engine.scan_csv_text(STATE["csv_text"], STATE["filename"], mode=m)
    payload = dict(STATE["cache"][m])
    payload["frozen_rings"] = list(STATE["frozen_rings"])
    payload["str_reports"] = list(STATE["str_reports"])
    payload["activity_log"] = list(STATE["activity_log"])[:8]
    return payload


@app.get("/health")
def health() -> dict[str, Any]:
    return {"status": "ok", "model": engine.get_model_summary()}


@app.get("/api/state")
def api_state(mode: str = Query("F1")) -> dict[str, Any]:
    return _get_result(mode)


@app.post("/api/scan-eod")
async def api_scan_eod(
    request: Request,
    mode: str = Query("F1"),
    filename: str = Query("uploaded_eod.csv"),
) -> JSONResponse:
    raw_bytes = await request.body()
    fname = unquote(request.headers.get("X-Filename", filename) or "uploaded_eod.csv")
    try:
        csv_text = raw_bytes.decode("utf-8")
    except UnicodeDecodeError:
        csv_text = raw_bytes.decode("latin-1")

    m = "F2" if str(mode).upper() == "F2" else "F1"
    result = engine.scan_csv_text(csv_text, fname, mode=m)
    if "error" in result:
        return JSONResponse(status_code=400, content=result)

    STATE["csv_text"] = csv_text
    STATE["filename"] = fname
    STATE["cache"] = {m: result}
    STATE["frozen_rings"] = []

    top_ring = result["rings"][0] if result["rings"] else None
    STATE["activity_log"].insert(0, {
        "initials": "EO",
        "tone": "mint",
        "actor": "Batch EOD",
        "text": f"quét {result['summary']['total_transactions']:,} dòng từ".replace(",", "."),
        "highlight": STATE["filename"],
        "time": "Vừa xong",
    })
    if top_ring:
        STATE["activity_log"].insert(0, {
            "initials": "MH",
            "tone": "mint",
            "actor": "MuleHunter AI",
            "text": "phát hiện cụm",
            "highlight": f"{top_ring['ring_id']} ({top_ring['account_count']} tài khoản)",
            "time": "Vừa xong",
        })

    return JSONResponse(content=_get_result(m))


class ActionPayload(BaseModel):
    ring_id: str
    action: str = "freeze"
    note: str = ""


@app.post("/api/action")
def api_action(body: ActionPayload) -> dict[str, Any]:
    _ensure_bootstrapped()
    if body.action == "freeze" and body.ring_id not in STATE["frozen_rings"]:
        STATE["frozen_rings"].append(body.ring_id)
        STATE["activity_log"].insert(0, {
            "initials": "RS",
            "tone": "mint",
            "actor": "Risk Ops",
            "text": "khoanh vùng tạm khóa",
            "highlight": body.ring_id,
            "time": "Vừa xong",
        })
    elif body.action == "str":
        str_id = f"STR-{datetime.now().strftime('%Y%m%d-%H%M%S')}"
        STATE["str_reports"].insert(0, {
            "str_id": str_id,
            "ring_id": body.ring_id,
            "created_at": datetime.now().strftime("%H:%M:%S %d/%m/%Y"),
            "status": "Đã khởi tạo (Chờ nộp SIMO)",
            "note": body.note or "Tổng hợp tự động từ MuleHunter Batch EOD 2-Pass",
        })
        STATE["activity_log"].insert(0, {
            "initials": "ST",
            "tone": "neutral",
            "actor": "Compliance",
            "text": "khởi tạo hồ sơ",
            "highlight": f"{str_id} ({body.ring_id})",
            "time": "Vừa xong",
        })
    return {
        "ok": True,
        "frozen_rings": STATE["frozen_rings"],
        "str_reports": STATE["str_reports"],
        "activity_log": STATE["activity_log"][:8],
    }


class CopilotQuery(BaseModel):
    prompt: str
    mode: str = "F1"


@app.post("/api/copilot")
def api_copilot(body: CopilotQuery) -> dict[str, Any]:
    data = _get_result(body.mode)
    s = data["summary"]
    rings = data["rings"]
    alerts = data["alerts"]
    q = body.prompt.lower().strip()

    if "so sánh" in q or "mode" in q or "f1" in q or "f2" in q:
        answer = (
            f"Trên lô **{data['filename']}** ({s['total_transactions']:,} giao dịch):\n"
            f"- **Mode F1 (Chính xác cao — Precision 93,9%, th_seed=0,649 / th_low=0,35):** gắn cờ **{s['f1_mode_flagged']} giao dịch**.\n"
            f"- **Mode F2 (Diệt bỏ sót — Recall 75,0%, th_seed=0,599 / th_low=0,15):** gắn cờ **{s['f2_mode_flagged']} giao dịch**.\n"
            f"- Hiện bạn đang xem **Mode {data['mode']}**: gồm **{s['seed_v1_count']} ca Seed V1** và **+{s['expanded_v2_count']} ca mở rộng Graph 2-Pass V2**, gom thành **{s['ring_count']} ổ rửa tiền** với tổng giá trị nghi vấn **{_fmt_vnd(s['total_risk_vnd'])}**."
        ).replace(",", ".")
    elif "vượt ngưỡng" in q or "tài khoản" in q:
        top_alerts = alerts[:5]
        lines = [
            f"- **{a['src']} → {a['dst']}** ({a['ring_id']}): Risk **{a['risk_score']:.2f}** ({a['stage']}) · {_fmt_vnd(a['amount_vnd'])} — _{a['reasons'][0]}_"
            for a in top_alerts
        ]
        answer = (
            f"Top **{len(top_alerts)}** giao dịch/tài khoản vượt ngưỡng cao nhất trong lô **{data['filename']}**:\n"
            + "\n".join(lines)
        )
    elif "chia nhỏ" in q or "400" in q:
        sub = [a for a in alerts if a["amount_vnd"] < 400_000_000][:5]
        lines = [
            f"- **{a['tx_id']}** ({a['src']} → {a['dst']}): **{_fmt_vnd(a['amount_vnd'])}** · Risk `{a['risk_score']:.2f}`"
            for a in sub
        ]
        answer = (
            f"Phát hiện **{s['sub_400m_structuring_count']} giao dịch nghi vấn chia nhỏ dưới ngưỡng 400 triệu VNĐ** (né báo cáo giao dịch giá trị lớn):\n"
            + ("\n".join(lines) if lines else "- Không có ca dưới 400 triệu trong chế độ hiện tại.")
        )
    else:
        top_r = rings[0] if rings else None
        if top_r:
            top_edges = top_r["edges"][:4]
            edge_lines = [
                f"- `{e['timestamp']}` **{e['source']} → {e['target']}**: {_fmt_vnd(e['amount_vnd'])} (Risk `{e['risk']:.2f}` · {e['stage']})"
                for e in top_edges
            ]
            answer = (
                f"**Tóm tắt cụm trọng điểm {top_r['ring_id']} ({top_r['topology']}):**\n"
                f"- Quy mô: **{top_r['account_count']} tài khoản** · **{top_r['tx_count']} giao dịch** ({top_r['seed_count']} Seed V1 + {top_r['expanded_count']} Graph 2-Pass V2).\n"
                f"- Tổng dòng tiền nghi vấn: **{_fmt_vnd(top_r['total_vnd'])}** · Điểm rủi ro đỉnh: **`{top_r['max_risk']:.4f}`**.\n"
                f"- Một số mắt xích tiêu biểu:\n" + "\n".join(edge_lines)
            )
        else:
            answer = f"Lô {data['filename']} hiện ghi nhận {s['flagged_count']} cảnh báo trên {s['total_transactions']} giao dịch."

    return {"answer": answer, "mode": data["mode"], "batch_id": data["batch_id"]}


@app.get("/api/str-export")
def api_str_export(ring_id: str = Query(""), mode: str = Query("F1")) -> JSONResponse:
    data = _get_result(mode)
    target_rings = [r for r in data["rings"] if r["ring_id"] == ring_id] if ring_id else data["rings"][:3]
    str_doc = {
        "report_type": "STR — Báo cáo Giao dịch Đáng ngờ (Cục Phòng chống rửa tiền / SIMO)",
        "generated_at": datetime.now().isoformat(),
        "batch_id": data["batch_id"],
        "source_log_file": data["filename"],
        "ai_engine": data["model_info"],
        "operating_mode": data["mode"],
        "summary": data["summary"],
        "flagged_rings": target_rings,
    }
    return JSONResponse(
        content=str_doc,
        headers={
            "Content-Disposition": f'attachment; filename="STR_{ring_id.replace("#", "") or data["batch_id"]}.json"'
        },
    )


@app.get("/api/sample-csv")
def api_sample_csv(kind: str = Query("momo")) -> FileResponse:
    path = SAMPLE_IBM_CSV if kind == "ibm" and SAMPLE_IBM_CSV.exists() else SAMPLE_MOMO_CSV
    return FileResponse(path=str(path), filename=path.name, media_type="text/csv")


@app.get("/api/memgraph/status")
def api_memgraph_status() -> dict[str, Any]:
    return get_memgraph_status()


@app.post("/api/memgraph/sync")
def api_memgraph_sync() -> dict[str, Any]:
    data = _get_result("F1")
    res = sync_rings_to_memgraph(data.get("rings", []), data["batch_id"])
    if res.get("ok"):
        STATE["activity_log"].insert(0, {
            "initials": "MG",
            "tone": "mint",
            "actor": "Memgraph",
            "text": f"đồng bộ {res['synced_nodes']} nút / {res['synced_edges']} cạnh",
            "highlight": "Memgraph Lab :3000",
            "time": "Vừa xong",
        })
        res["activity_log"] = STATE["activity_log"][:8]
    return res


@app.get("/api/memgraph/cypher")
def api_memgraph_cypher(ring_id: str = Query("")) -> dict[str, Any]:
    data = _get_result("F1")
    rings = data.get("rings", [])
    ring = next((r for r in rings if r["ring_id"] == ring_id), rings[0] if rings else None)
    pack = build_cypher_pack(ring, data["batch_id"])
    pack["status"] = get_memgraph_status()
    return pack


# Mount static web assets & root index
app.mount("/assets", StaticFiles(directory=str(WEB_DIR / "assets")), name="assets")


@app.get("/")
def serve_index() -> FileResponse:
    return FileResponse(str(WEB_DIR / "index.html"), headers={"Cache-Control": "no-store"})


@app.get("/styles.css")
def serve_css() -> FileResponse:
    return FileResponse(str(WEB_DIR / "styles.css"), media_type="text/css", headers={"Cache-Control": "no-store"})


@app.get("/app.js")
def serve_js() -> FileResponse:
    return FileResponse(str(WEB_DIR / "app.js"), media_type="application/javascript", headers={"Cache-Control": "no-store"})


@app.get("/graph_view.js")
def serve_graph_js() -> FileResponse:
    return FileResponse(str(WEB_DIR / "graph_view.js"), media_type="application/javascript", headers={"Cache-Control": "no-store"})


if __name__ == "__main__":
    _ensure_bootstrapped()
    print("Starting AML Copilot (MuleHunter Batch EOD) on http://127.0.0.1:8080")
    uvicorn.run(app, host="127.0.0.1", port=8080, log_level="info")
