# MuleHunter AI — Hệ thống Phát hiện Ổ rửa tiền & Tài khoản trung gian đa ngân hàng

**MuleHunter AI** là hệ thống phát hiện rửa tiền (AML) dành cho hệ sinh thái Ví điện tử **MoMo**, kết hợp **60 đặc trưng đồ thị dòng tiền không rò rỉ dữ liệu**, tổ hợp **Calibrated Soft Vote (50% XGBoost + 50% LightGBM)** và **Truy vết Đồ thị 3 tầng** nhằm khoanh vùng trọn vẹn mạng lưới tài khoản trung gian (*Mule accounts*) và xuất hồ sơ giao dịch đáng ngờ (**STR** theo Thông tư 09/2023/TT-NHNN).

---

## 1. Bài toán & Giải pháp

- **Bài toán thực tế:** Tội phạm rửa tiền chia nhỏ giao dịch dưới ngưỡng **400 triệu đồng** (*Structuring*) qua nhiều tài khoản trung gian để né luật cứng, khiến hệ thống AML truyền thống ngập báo động giả và bỏ sót toàn bộ mạng lưới liên đới.
- **Giải pháp MuleHunter AI:**
  1. **60 đặc trưng Batch EOD (0% Future Leakage):** chuẩn hóa đa tiền tệ sang USD, đo bậc gom/tán (*Fan-in / Fan-out*), phương sai thời gian $O(1)$ theo chuẩn IBM ICAIF 2024, và quét ngược trong ngày không nhìn sang ngày kế tiếp.
  2. **Mô hình Quán quân (`Calibrated Soft Vote`):** Đấu loại 55 tổ hợp từ 4 dòng mô hình trên tập chia **cắt trọn từng ngày** (`Train` / `Val` / `Test` độc lập hoàn toàn), hiệu chuẩn xác suất bằng *Sigmoid Calibration* (3-fold OOF).
  3. **Truy vết Đồ thị 3 tầng:**
     - **Tầng 1 (Phát hiện trực tiếp — Seed):** `p ≥ 0,3346` — bắt cực chặt tâm ổ.
     - **Tầng 2 (Mở rộng liên đới — 2-Pass 24h):** `p ≥ 0,0500` (chặn super-node ≤ 80) — kéo các mắt xích liên quan quanh tâm ổ.
     - **Tầng 3 (Truy ngược sao kê lịch sử):** `p ≥ 0,0300` + nút **`+ Mở rộng sao kê (+1 hop)`** giúp điều tra viên nhìn trọn 100% đường dây chỉ bằng một cú bấm.

### Kết quả kiểm chứng trên tập IBM AML `HI-Small` (`863.900` giao dịch Test cắt trọn ngày)

| Mô hình (Batch EOD — 60 đặc trưng) | ROC-AUC | PR-AUC | **Test F1** | Precision | Recall | TP | FP |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| GraphSAGE (GNN) | 0,9727 | 0,6836 | 0,6067 | — | — | — | — |
| CatBoost | 0,9901 | 0,7488 | 0,7067 | — | — | — | — |
| LightGBM | 0,9908 | 0,7602 | 0,7361 | — | — | — | — |
| XGBoost | 0,9912 | 0,7626 | 0,7466 | — | — | — | — |
| **Calibrated Soft Vote (50% XGB + 50% LGB) + Truy vết 2 vòng** | **0,9913** | **0,7661** | **0,7894** | **88,20%** | **71,45%** | **1.151** | **154** |

> Trên tập kiểm định (Val, `482.773` GD): **Precision 97,41%** (chỉ 8 báo động giả). Giữ hơn **99,98%** giao dịch sạch đi qua êm mượt.

---

## 2. Khởi chạy Demo nhanh trong 2 phút

> **Yêu cầu:** Python 3.10+ và trình duyệt (Chrome / Edge). Chạy trực tiếp trên CPU, **không cần GPU hay Docker**.

```powershell
# Bước 1: Giải nén MuleHunter_AI_SourceCode.zip và vào thư mục dự án
cd MuleHunter_AI

# Bước 2: Cài đặt thư viện (chỉ cần chạy 1 lần)
pip install -r requirements.txt

# Bước 3: Khởi động Web Workbench (cổng 8080)
python eod_server.py
```

Mở trình duyệt tại:
- **Giao diện Web điều tra AML:** `http://127.0.0.1:8080/` (kiểm tra trạng thái tại `http://127.0.0.1:8080/health`)

---

## 3. Kịch bản Trải nghiệm Thực tế cho Ban Giám khảo (Kiểm thử mù 100%)

Khi mới mở `http://127.0.0.1:8080/`, hệ thống nạp sẵn log mẫu **9.370 giao dịch** (`data/samples/eod_log_momo_20261201.csv`, phát hiện `21` ổ rửa tiền, `Precision 98,1%`, `F1 93,5%`). Để kiểm chứng mô hình chạy thật trên dữ liệu không có nhãn:

1. **Tải tệp kiểm thử mù (`0` nhãn):**
   - Tại trang **Home**, bấm khung **Kéo-thả Log Cuối Ngày** và chọn `data/samples/test_1_case_upload.csv` (`1.730` giao dịch thực tế đã xóa sạch cột `Is Laundering`, ẩn duy nhất **1 ổ rửa tiền gồm 14 giao dịch** — đối chiếu đáp án tại `data/samples/test_1_case_dap_an.md`).
2. **Quan sát kết quả quét tức thì (~`312 ms`):**
   - Tự động phát hiện **`10/14`** giao dịch (`4` Trực tiếp · `2` Liên đới · `4` Truy ngược lịch sử) thuộc cụm **`#AML-804`** với **0 báo động giả (`FP = 0`)**.
3. **Mở Sơ đồ dòng tiền 3 tầng:**
   - Bấm **`Mở sơ đồ →`** trên thẻ `#AML-804` để mở đồ thị tương tác **AntV G6** (hỗ trợ 3 bố cục: *Dagre Trái → Phải*, *Đồng tâm Hub*, *Lực đồ thị*; bấm từng nút/mũi tên xem giải thích AI; bấm **▶ Tua dòng tiền** để phát lại theo thời gian).
4. **Mở rộng Sao kê (+1 hop) — phủ trọn `14/14` mắt xích:**
   - Bấm **`+ Mở rộng sao kê (+4 GD)`** ở góc trên bên trái đồ thị → 4 giao dịch gom tiền đầu ngày của tâm ổ hiện ra (`Sao kê +1 hop`), phủ trọn **14/14 giao dịch thật** (`0` giao dịch sạch lọt vào).
5. **Xuất Hồ sơ STR:**
   - Bấm **`Xuất STR cụm này`** ở góc trên phải → xác nhận tải ngay tệp báo cáo `.json` tổng hợp đầy đủ bằng chứng phục vụ lập báo cáo STR gửi **Cục Phòng, chống rửa tiền (NHNN)** theo **Thông tư 09/2023/TT-NHNN**.

---

## 4. Cấu trúc Thư mục Dự án

```text
Fintech/
├── eod_server.py           # FastAPI Web Server (UI + REST API + Slides trên cổng 8080)
├── eod_engine.py           # ML Inference Engine (60 đặc trưng + Calibrated XGB/LGB + Truy vết 3 tầng)
├── README.md               # Tài liệu tổng quan & hướng dẫn trải nghiệm (tệp này)
├── requirements.txt        # Thư viện chạy Web App & ML Engine
├── requirements-dev.txt    # Thư viện huấn luyện, benchmark & dựng PPTX
│
├── web_eod/                # Giao diện Web Batch EOD Workbench (AntV G6 v5, KPIs, STR Modal)
├── kwan_exp/               # Mô hình Quán quân HI-Small & báo cáo đánh giá (863.900 GD Test)
├── data/samples/           # Dữ liệu mẫu kiểm thử (test_1_case_upload.csv, eod_log_momo_20261201.csv)
├── notebooks/              # Kaggle GPU Notebooks huấn luyện (Realtime v5, Batch EOD, LI-Small Fixed)
├── docs/                   # Tài liệu kỹ thuật, sơ đồ kiến trúc (diagrams/) & bài báo tham khảo (papers/)
├── mulehunter/ & web/      # Kiến trúc Real-Time MVP tham khảo (FastAPI + ONNX GraphSAGE)
├── benchmarks/ & tests/    # Script benchmark độ trễ & unit tests
└── output/ & artifacts/    # Lưu trữ kết quả benchmark lịch sử
```

---

## 5. REST API chính (`eod_server.py`)

| Method | Endpoint | Chức năng |
| :--- | :--- | :--- |
| `GET` | `/health` | Trạng thái server & thông số mô hình đang chạy |
| `GET` | `/api/state` | Toàn bộ kết quả đối soát hiện tại (KPIs, danh sách ổ, đồ thị, cảnh báo) |
| `POST` | `/api/scan-eod` | Gửi nội dung CSV để chấm điểm Batch EOD + Truy vết 3 tầng |
| `POST` | `/api/action` | Lưu thao tác điều tra (khoanh vùng cụm, ghi nhật ký STR) |
| `GET` | `/api/str-export?ring_id=...` | Tải tệp JSON hồ sơ STR cho cụm chỉ định |
| `GET` | `/api/sample-csv?name=momo\|ibm` | Tải bộ CSV mẫu kiểm thử |
