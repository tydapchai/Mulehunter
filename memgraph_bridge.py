"""
Memgraph + Memgraph Lab Bolt Bridge for MuleHunter EOD.
Uses the official `neo4j` Bolt driver (bundled in .deps/) to sync detected AML rings
into Memgraph (bolt://127.0.0.1:7687) and generate ready-to-run Cypher queries for Memgraph Lab (http://localhost:3000).
"""
from __future__ import annotations

import os
import socket
import sys
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent
DEPS_DIR = ROOT_DIR / ".deps"
if DEPS_DIR.exists() and str(DEPS_DIR) not in sys.path:
    sys.path.insert(0, str(DEPS_DIR))

try:
    from neo4j import GraphDatabase
except ImportError:
    GraphDatabase = None

BOLT_URI = os.environ.get("MEMGRAPH_BOLT_URI", "bolt://127.0.0.1:7687")
MEMGRAPH_LAB_URL = os.environ.get("MEMGRAPH_LAB_URL", "http://localhost:3000")


def _tcp_open(host: str = "127.0.0.1", port: int = 7687, timeout: float = 0.6) -> bool:
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False


def get_memgraph_status() -> dict[str, Any]:
    bolt_up = _tcp_open("127.0.0.1", 7687, 0.5)
    lab_up = _tcp_open("127.0.0.1", 3000, 0.5)
    return {
        "connected": bolt_up,
        "lab_running": lab_up,
        "bolt_uri": BOLT_URI,
        "lab_url": MEMGRAPH_LAB_URL,
        "driver_ready": GraphDatabase is not None,
        "start_command": "docker compose -f docker-compose.memgraph.yml up -d",
    }


def sync_rings_to_memgraph(rings: list[dict[str, Any]], batch_id: str) -> dict[str, Any]:
    st = get_memgraph_status()
    if not st["driver_ready"]:
        return {"ok": False, "error": "Chưa có driver neo4j Bolt.", **st}
    if not st["connected"]:
        return {
            "ok": False,
            "error": (
                "Memgraph chưa chạy trên cổng 7687. Hãy mở Docker Desktop và chạy: "
                "docker compose -f docker-compose.memgraph.yml up -d"
            ),
            **st,
        }

    nodes_payload = []
    edges_payload = []
    seen_nodes = set()
    for ring in rings:
        rid = ring["ring_id"]
        for n in ring.get("nodes", []):
            if n["id"] not in seen_nodes:
                seen_nodes.add(n["id"])
                nodes_payload.append({
                    "id": n["id"],
                    "bank": n["bank"],
                    "account": n["account"],
                    "role": n["role"],
                    "risk": float(n["risk"]),
                    "in_deg": int(n["in_deg"]),
                    "out_deg": int(n["out_deg"]),
                    "ring_id": rid,
                    "batch_id": batch_id,
                })
        for e in ring.get("edges", []):
            edges_payload.append({
                "tx_id": e["id"],
                "source": e["source"],
                "target": e["target"],
                "amount_vnd": float(e["amount_vnd"]),
                "risk": float(e["risk"]),
                "stage": e["stage"],
                "timestamp": e["timestamp"],
                "channel": e["channel"],
                "ring_id": rid,
                "batch_id": batch_id,
            })

    try:
        driver = GraphDatabase.driver(BOLT_URI, auth=("", ""))
        with driver.session() as session:
            session.run("MATCH (n:Account {batch_id: $bid}) DETACH DELETE n", bid=batch_id)
            session.run(
                """
                UNWIND $nodes AS row
                MERGE (a:Account {id: row.id})
                SET a.bank = row.bank,
                    a.account = row.account,
                    a.role = row.role,
                    a.risk = row.risk,
                    a.in_deg = row.in_deg,
                    a.out_deg = row.out_deg,
                    a.ring_id = row.ring_id,
                    a.batch_id = row.batch_id
                """,
                nodes=nodes_payload,
            )
            session.run(
                """
                UNWIND $edges AS e
                MATCH (s:Account {id: e.source}), (t:Account {id: e.target})
                MERGE (s)-[r:TRANSFER {tx_id: e.tx_id}]->(t)
                SET r.amount_vnd = e.amount_vnd,
                    r.risk = e.risk,
                    r.stage = e.stage,
                    r.timestamp = e.timestamp,
                    r.channel = e.channel,
                    r.ring_id = e.ring_id,
                    r.batch_id = e.batch_id
                """,
                edges=edges_payload,
            )
        driver.close()
        return {
            "ok": True,
            "synced_nodes": len(nodes_payload),
            "synced_edges": len(edges_payload),
            "ring_count": len(rings),
            "batch_id": batch_id,
            **st,
        }
    except Exception as exc:
        return {"ok": False, "error": f"Lỗi đồng bộ Memgraph: {exc}", **st}


def build_cypher_pack(ring: dict[str, Any] | None, batch_id: str) -> dict[str, Any]:
    rid = ring["ring_id"] if ring else "#AML-804"
    queries = [
        {
            "title": f"1. Xem toàn bộ ổ {rid} trên Memgraph Lab",
            "cypher": f"MATCH p=(s:Account)-[r:TRANSFER {{ring_id: '{rid}'}}]->(t:Account)\nRETURN p;",
        },
        {
            "title": "2. Truy vết vòng rửa tiền 2 → 6 bước (Multi-Hop Cycle)",
            "cypher": (
                "MATCH p=(a:Account)-[:TRANSFER*2..6]->(a)\n"
                "WHERE ALL(r IN relationships(p) WHERE r.risk >= 0.35)\n"
                "RETURN p LIMIT 25;"
            ),
        },
        {
            "title": "3. Tìm Mule trung gian (Vừa gom Fan-in vừa rải Fan-out)",
            "cypher": (
                "MATCH (src:Account)-[r1:TRANSFER]->(mule:Account)-[r2:TRANSFER]->(dst:Account)\n"
                "WHERE mule.risk >= 0.75\n"
                "RETURN src, r1, mule, r2, dst LIMIT 60;"
            ),
        },
    ]

    # Also build standalone seed script so user can paste directly into Memgraph Lab even without Bolt
    seed_lines = [f"// MuleHunter EOD Cypher Export — {rid} ({batch_id})"]
    if ring:
        for n in ring.get("nodes", []):
            nid = n["id"].replace("'", "")
            seed_lines.append(
                f"MERGE (:Account {{id: '{nid}', bank: '{n['bank']}', account: '{n['account']}', "
                f"role: '{n['role']}', risk: {n['risk']}, ring_id: '{rid}'}});"
            )
        for e in ring.get("edges", []):
            s_id = e["source"].replace("'", "")
            t_id = e["target"].replace("'", "")
            seed_lines.append(
                f"MATCH (s:Account {{id: '{s_id}'}}), (t:Account {{id: '{t_id}'}}) "
                f"MERGE (s)-[:TRANSFER {{tx_id: '{e['id']}', amount_vnd: {e['amount_vnd']}, "
                f"risk: {e['risk']}, stage: '{e['stage']}', ring_id: '{rid}'}}]->(t);"
            )
    seed_lines.append(f"MATCH p=(s:Account)-[r:TRANSFER {{ring_id: '{rid}'}}]->(t:Account) RETURN p;")

    return {
        "ring_id": rid,
        "batch_id": batch_id,
        "queries": queries,
        "import_script": "\n".join(seed_lines),
    }
