import json
import math
import time
from collections import defaultdict, deque
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import torch

from mulehunter.features import encode
from mulehunter.graph import History, inspect
from mulehunter.training.dataset import read_events
from mulehunter.training.metrics import best_f1_threshold, metrics
from mulehunter.training.model import GraphSAGE


class StreamingGFP:
    """
    Pure-Python streaming Graph Feature Preprocessor (inspired by IBM Research GFP).
    Maintains strictly causal sliding windows (1h and 24h) over the Account-Transfer graph
    and computes vertex statistics + explicit AML subgraph pattern features in O(k) time.
    """

    def __init__(self, short_window=3600.0, long_window=86400.0):
        self.short_window = short_window
        self.long_window = long_window
        self.out_edges = defaultdict(deque)  # acc -> deque of (ts, target, amount)
        self.in_edges = defaultdict(deque)   # acc -> deque of (ts, source, amount)
        self.pair_count = defaultdict(int)   # (src, dst) -> historical count in long window

    def _prune(self, q, cutoff):
        while q and q[0][0] < cutoff:
            q.popleft()

    def _stats(self, q, now, window):
        cutoff = now - window
        cnt = 0
        total = 0.0
        sq_total = 0.0
        max_amt = 0.0
        peers = set()
        last_ts = -1.0
        # Iterate from newest to oldest
        for ts, peer, amt in reversed(q):
            if ts >= now:
                continue
            if ts < cutoff:
                break
            cnt += 1
            total += amt
            sq_total += amt * amt
            if amt > max_amt:
                max_amt = amt
            peers.add(peer)
            if last_ts < 0:
                last_ts = ts
        mean = total / cnt if cnt else 0.0
        var = max(0.0, (sq_total / cnt) - mean * mean) if cnt else 0.0
        std = math.sqrt(var)
        recency = (now - last_ts) if last_ts >= 0 else window
        return cnt, len(peers), math.log1p(total), math.log1p(mean), math.log1p(max_amt), math.log1p(std), math.log1p(recency)

    def extract_and_update(self, event):
        now = event.timestamp
        src = event.source_account
        dst = event.target_account
        amt = event.amount

        # Prune beyond long_window (24h)
        long_cut = now - self.long_window
        self._prune(self.out_edges[src], long_cut)
        self._prune(self.in_edges[src], long_cut)
        self._prune(self.out_edges[dst], long_cut)
        self._prune(self.in_edges[dst], long_cut)

        # Short-window (1h) & Long-window (24h) vertex statistics for source & target
        src_out_1h = self._stats(self.out_edges[src], now, self.short_window)
        src_in_1h = self._stats(self.in_edges[src], now, self.short_window)
        dst_out_1h = self._stats(self.out_edges[dst], now, self.short_window)
        dst_in_1h = self._stats(self.in_edges[dst], now, self.short_window)

        src_out_24h = self._stats(self.out_edges[src], now, self.long_window)
        src_in_24h = self._stats(self.in_edges[src], now, self.long_window)
        dst_out_24h = self._stats(self.out_edges[dst], now, self.long_window)
        dst_in_24h = self._stats(self.in_edges[dst], now, self.long_window)

        # Explicit AML Pattern Features (strictly causal: ts < now)
        # 1. Pass-through: src received money within last 60s or 600s, and similar amount ratio
        pt_60s = 0
        pt_600s = 0
        best_amt_match = 0.0
        for ts, _, in_amt in reversed(self.in_edges[src]):
            if ts >= now:
                continue
            dt = now - ts
            if dt > 600.0:
                break
            pt_600s += 1
            if dt <= 60.0:
                pt_60s += 1
            if in_amt > 0:
                ratio = min(amt, in_amt) / max(amt, in_amt)
                if ratio > best_amt_match:
                    best_amt_match = ratio

        # 2. 2-Cycle (dst -> src in 24h) & 3-Cycle (dst -> mid -> src in 1h)
        cycle_2 = sum(1 for ts, peer, _ in self.out_edges[dst] if ts < now and peer == src)
        dst_next = {peer for ts, peer, _ in self.out_edges[dst] if now - self.short_window <= ts < now}
        cycle_3 = 0
        for mid in list(dst_next)[:16]:
            if any(now - self.short_window <= ts < now and peer == src for ts, peer, _ in self.out_edges[mid]):
                cycle_3 += 1

        # 3. Pair & reverse-pair frequency in 24h
        pair_cnt = sum(1 for ts, peer, _ in self.out_edges[src] if ts < now and peer == dst)
        rev_pair_cnt = cycle_2

        # 4. Transaction & Temporal Metadata
        dt_obj = datetime.fromtimestamp(now, tz=timezone.utc)
        hour = dt_obj.hour
        dow = dt_obj.weekday()
        src_bank = src.split(":", 1)[0]
        dst_bank = dst.split(":", 1)[0]
        same_bank = 1.0 if src_bank == dst_bank else 0.0
        self_loop = 1.0 if src == dst else 0.0

        log_amt = math.log1p(amt)
        # Ratios comparing current amount to source/target historical mean
        amt_vs_src_out = log_amt - src_out_24h[3]
        amt_vs_dst_in = log_amt - dst_in_24h[3]
        src_flow_balance = src_in_24h[2] - src_out_24h[2]
        dst_flow_balance = dst_in_24h[2] - dst_out_24h[2]

        feats = [
            log_amt,
            math.sin(2 * math.pi * hour / 24.0),
            math.cos(2 * math.pi * hour / 24.0),
            float(dow),
            same_bank,
            self_loop,
            float(pt_60s),
            float(pt_600s),
            best_amt_match,
            float(cycle_2),
            float(cycle_3),
            math.log1p(pair_cnt),
            math.log1p(rev_pair_cnt),
            amt_vs_src_out,
            amt_vs_dst_in,
            src_flow_balance,
            dst_flow_balance,
            *src_out_1h,
            *src_in_1h,
            *dst_out_1h,
            *dst_in_1h,
            *src_out_24h,
            *src_in_24h,
            *dst_out_24h,
            *dst_in_24h,
        ]

        # Update graph state AFTER feature extraction (strictly causal)
        self.out_edges[src].append((now, dst, amt))
        self.in_edges[dst].append((now, src, amt))
        return feats


def run_benchmark():
    import xgboost as xgb

    csv_path = Path("data/raw/HI-Small_Trans.csv")
    if not csv_path.exists():
        raise SystemExit(f"Missing {csv_path}")

    t0 = time.perf_counter()
    print("Loading IBM AML dataset (stride=40, limit=0 — exact same split as artifacts/ibm-aml)...")
    rows = read_events(csv_path, limit=0, stride=40)
    train_cut, test_cut = [rows[int(len(rows) * ratio)][0].timestamp for ratio in (0.70, 0.85)]

    # 1. Extract GFP features + GraphSAGE snapshots in a single chronological pass
    print(f"Extracting streaming GFP + 2-Hop GraphSAGE features for {len(rows):,} transactions...")
    gfp = StreamingGFP()
    history = History()
    gfp_features = []
    gnn_snapshots = []
    labels = []
    splits = []
    rule_counts = []

    for event, label in rows:
        split = 0 if event.timestamp < train_cut else 1 if event.timestamp < test_cut else 2
        gfp_features.append(gfp.extract_and_update(event))
        snap = inspect(event, history.adjacent)
        gnn_snapshots.append(encode(snap))
        rule_counts.append(len(snap[-1]))
        labels.append(label)
        splits.append(split)
        history.add(event)

    X_gfp = np.asarray(gfp_features, dtype=np.float32)
    y = np.asarray(labels, dtype=np.int32)
    splits = np.asarray(splits)
    train_idx = np.flatnonzero(splits == 0)
    val_idx = np.flatnonzero(splits == 1)
    test_idx = np.flatnonzero(splits == 2)
    rules_test = np.asarray(rule_counts)[test_idx]
    budget = int((rules_test > 0).sum())

    print(f"Feature extraction done in {time.perf_counter() - t0:.1f}s | GFP shape: {X_gfp.shape}")
    print(f"Splits -> Train: {len(train_idx)} ({y[train_idx].sum()} pos) | Val: {len(val_idx)} ({y[val_idx].sum()} pos) | Test: {len(test_idx)} ({y[test_idx].sum()} pos)")

    # 2. Extract 64-dim GraphSAGE Embeddings from existing trained checkpoint (trained ONLY on train_idx)
    ckpt_path = Path("artifacts/ibm-aml/model.pt")
    ckpt = torch.load(ckpt_path, map_location="cpu", weights_only=True)
    gnn_model = GraphSAGE()
    gnn_model.load_state_dict(ckpt["weights"])
    gnn_model.eval()

    x_t, a_t, c_t = (torch.from_numpy(np.stack(parts)) for parts in zip(*gnn_snapshots))
    del gnn_snapshots

    gnn_embeds = []
    gnn_logits = []
    with torch.no_grad():
        for start in range(0, len(rows), 2048):
            xb = x_t[start:start + 2048]
            ab = a_t[start:start + 2048]
            cb = c_t[start:start + 2048]
            emb = gnn_model.first(xb, ab).relu()
            emb = gnn_model.second(emb, ab).relu()
            pair_emb = torch.cat((emb[:, 0], emb[:, 1]), dim=1)
            logit = gnn_model.head(torch.cat((pair_emb, cb), dim=1))
            gnn_embeds.append(pair_emb.numpy())
            gnn_logits.append(logit.numpy())

    X_gnn_emb = np.vstack(gnn_embeds)
    gnn_logit_all = np.vstack(gnn_logits)
    # NVIDIA Blueprint style: GraphSAGE Embeddings + Raw/GFP features -> XGBoost
    X_hybrid = np.hstack([X_gfp, X_gnn_emb, gnn_logit_all])
    X_gnn_only_xgb = np.hstack([X_gnn_emb, c_t.numpy(), x_t[:, 0].numpy(), x_t[:, 1].numpy()])

    pos_weight = float((y[train_idx] == 0).sum() / max(1, (y[train_idx] == 1).sum()))

    def train_and_eval_xgb(name, X_mat):
        t_start = time.perf_counter()
        dtrain = xgb.DMatrix(X_mat[train_idx], label=y[train_idx])
        dval = xgb.DMatrix(X_mat[val_idx], label=y[val_idx])
        dtest = xgb.DMatrix(X_mat[test_idx], label=y[test_idx])
        dtest_1k = xgb.DMatrix(X_mat[test_idx[:1000]])

        params = {
            "objective": "binary:logistic",
            "eval_metric": "aucpr",
            "max_depth": 4,
            "eta": 0.05,
            "subsample": 0.8,
            "colsample_bytree": 0.8,
            "min_child_weight": 5,
            "scale_pos_weight": pos_weight,
            "seed": 42,
            "nthread": 4,
            "tree_method": "hist",
        }
        booster = xgb.train(
            params,
            dtrain,
            num_boost_round=400,
            evals=[(dval, "val")],
            early_stopping_rounds=40,
            verbose_eval=False,
        )
        best_iter = booster.best_iteration + 1
        val_probs = booster.predict(dval, iteration_range=(0, best_iter))
        test_probs = booster.predict(dtest, iteration_range=(0, best_iter))
        train_sec = time.perf_counter() - t_start

        t_inf = time.perf_counter()
        _ = booster.predict(dtest_1k, iteration_range=(0, best_iter))
        ms_per_tx = (time.perf_counter() - t_inf) * 1000.0 / 1000.0

        th = best_f1_threshold(y[val_idx], val_probs)
        m_val_op = metrics(y[test_idx], test_probs, test_probs >= th)

        top = np.zeros(len(test_idx), dtype=bool)
        top[np.argsort(-test_probs, kind="stable")[:budget]] = True
        recall_budget = metrics(y[test_idx], test_probs, top)["recall"]

        return {
            "method": name,
            "roc_auc": m_val_op["roc_auc"],
            "pr_auc_ap": m_val_op["pr_auc_ap"],
            "recall_at_rules_budget": recall_budget,
            "val_f1_threshold": th,
            "precision_at_val_th": m_val_op["precision"],
            "recall_at_val_th": m_val_op["recall"],
            "best_trees": best_iter,
            "train_seconds": round(train_sec, 2),
            "xgb_ms_per_tx": round(ms_per_tx, 4),
        }

    results = []
    results.append(train_and_eval_xgb("GraphSAGE_Emb + XGBoost (NVIDIA style, old features)", X_gnn_only_xgb))
    results.append(train_and_eval_xgb("GFP + XGBoost (IBM Research style)", X_gfp))
    results.append(train_and_eval_xgb("GFP + GraphSAGE_Emb + XGBoost (Full Hybrid)", X_hybrid))

    out_path = Path("artifacts/ibm-aml/comparison_gfp_xgb.json")
    out_path.write_text(json.dumps(results, indent=2), encoding="utf-8")
    print("\n=== BENCHMARK RESULTS ON IBM AML TEST SET (19,054 rows, 37 positives) ===")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    run_benchmark()
