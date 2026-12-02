"""
Generate native 16:9 PowerPoint deck (MuleHunter_AI_MoMo_Talent.pptx)
matching the approved 11-slide MoMo Talent script + Customer.io / Figma SaaS Light palette.
"""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / ".deps"))

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Inches, Pt

SLIDES_DIR = Path(__file__).resolve().parent
ASSETS = SLIDES_DIR / "assets"
OUT_PPTX = SLIDES_DIR / "MuleHunter_AI_MoMo_Talent.pptx"

# Palette
C_BG = RGBColor(0xF6, 0xFA, 0xF8)
C_WHITE = RGBColor(0xFF, 0xFF, 0xFF)
C_SOFT = RGBColor(0xEF, 0xF5, 0xF2)
C_BORDER = RGBColor(0xDC, 0xE5, 0xE1)
C_INK = RGBColor(0x14, 0x1C, 0x1A)
C_MUTED = RGBColor(0x4C, 0x5D, 0x59)
C_TEAL = RGBColor(0x00, 0x68, 0x5F)
C_TEAL_SOFT = RGBColor(0xE3, 0xF5, 0xF2)
C_RED = RGBColor(0xBF, 0x07, 0x15)
C_RED_SOFT = RGBColor(0xFD, 0xEC, 0xEC)
C_AMBER = RGBColor(0xD9, 0x77, 0x06)
C_AMBER_SOFT = RGBColor(0xFE, 0xF3, 0xC7)
C_INDIGO = RGBColor(0x4F, 0x46, 0xE5)
C_INDIGO_SOFT = RGBColor(0xEE, 0xF2, 0xFF)
C_SLATE = RGBColor(0x64, 0x74, 0x8B)

FONT_HEAD = "Segoe UI"
FONT_BODY = "Segoe UI"
FONT_MONO = "Consolas"


def new_slide(prs: Presentation, notes: str = ""):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = C_BG
    if notes:
        slide.notes_slide.notes_text_frame.text = notes
    return slide


def add_header(slide, kicker: str, title: str, subtitle: str = "", page_num: int = 1):
    # Kicker
    tb = slide.shapes.add_textbox(Inches(0.6), Inches(0.35), Inches(11.5), Inches(0.3))
    p = tb.text_frame.paragraphs[0]
    r = p.add_run()
    r.text = kicker.upper()
    r.font.name = FONT_HEAD
    r.font.size = Pt(10.5)
    r.font.bold = True
    r.font.color.rgb = C_TEAL

    # Title
    tb2 = slide.shapes.add_textbox(Inches(0.6), Inches(0.62), Inches(12.1), Inches(0.6))
    tf2 = tb2.text_frame
    tf2.word_wrap = True
    p2 = tf2.paragraphs[0]
    r2 = p2.add_run()
    r2.text = title
    r2.font.name = FONT_HEAD
    r2.font.size = Pt(24)
    r2.font.bold = True
    r2.font.color.rgb = C_INK

    if subtitle:
        tb3 = slide.shapes.add_textbox(Inches(0.6), Inches(1.18), Inches(12.1), Inches(0.42))
        tf3 = tb3.text_frame
        tf3.word_wrap = True
        p3 = tf3.paragraphs[0]
        r3 = p3.add_run()
        r3.text = subtitle
        r3.font.name = FONT_BODY
        r3.font.size = Pt(12.5)
        r3.font.color.rgb = C_MUTED

    add_footer(slide, page_num)


def add_footer(slide, page_num: int, left_text: str = "MuleHunter AI — MoMo Talent Presentation"):
    line = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.6), Inches(6.95), Inches(12.13), Inches(0.015))
    line.fill.solid()
    line.fill.fore_color.rgb = C_BORDER
    line.line.fill.background()

    tb = slide.shapes.add_textbox(Inches(0.6), Inches(7.02), Inches(8.0), Inches(0.3))
    r = tb.text_frame.paragraphs[0].add_run()
    r.text = left_text
    r.font.name = FONT_BODY
    r.font.size = Pt(9.5)
    r.font.color.rgb = C_MUTED

    tb_r = slide.shapes.add_textbox(Inches(11.3), Inches(7.02), Inches(1.43), Inches(0.3))
    p = tb_r.text_frame.paragraphs[0]
    p.alignment = PP_ALIGN.RIGHT
    rr = p.add_run()
    rr.text = f"{page_num:02d} / 11"
    rr.font.name = FONT_MONO
    rr.font.size = Pt(9.5)
    rr.font.bold = True
    rr.font.color.rgb = C_MUTED


def add_card(slide, left, top, width, height, title="", body="", accent=None, bg_color=C_WHITE, big_stat=None, stat_color=C_TEAL, badge=None, badge_bg=C_TEAL_SOFT, badge_fg=C_TEAL):
    box = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(left), Inches(top), Inches(width), Inches(height))
    box.adjustments[0] = 0.06
    box.fill.solid()
    box.fill.fore_color.rgb = bg_color
    box.line.color.rgb = C_BORDER
    box.line.width = Pt(1)

    if accent is not None:
        bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(left + 0.08), Inches(top + 0.02), Inches(width - 0.16), Inches(0.06))
        bar.fill.solid()
        bar.fill.fore_color.rgb = accent
        bar.line.fill.background()

    y = top + 0.18
    if badge:
        pil = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(left + 0.18), Inches(y), Inches(min(width - 0.36, 2.85)), Inches(0.28))
        pil.adjustments[0] = 0.5
        pil.fill.solid()
        pil.fill.fore_color.rgb = badge_bg
        pil.line.fill.background()
        tfp = pil.text_frame
        tfp.margin_left = Inches(0.08)
        tfp.margin_top = Inches(0.02)
        p = tfp.paragraphs[0]
        r = p.add_run()
        r.text = badge
        r.font.name = FONT_HEAD
        r.font.size = Pt(9.5)
        r.font.bold = True
        r.font.color.rgb = badge_fg
        y += 0.36

    if big_stat:
        tb_s = slide.shapes.add_textbox(Inches(left + 0.18), Inches(y), Inches(width - 0.36), Inches(0.55))
        r = tb_s.text_frame.paragraphs[0].add_run()
        r.text = big_stat
        r.font.name = FONT_HEAD
        r.font.size = Pt(28)
        r.font.bold = True
        r.font.color.rgb = stat_color
        y += 0.58

    if title:
        tb_t = slide.shapes.add_textbox(Inches(left + 0.18), Inches(y), Inches(width - 0.36), Inches(0.45))
        tf_t = tb_t.text_frame
        tf_t.word_wrap = True
        r = tf_t.paragraphs[0].add_run()
        r.text = title
        r.font.name = FONT_HEAD
        r.font.size = Pt(14)
        r.font.bold = True
        r.font.color.rgb = C_INK
        y += 0.38 if len(title) < 34 else 0.58

    if body:
        tb_b = slide.shapes.add_textbox(Inches(left + 0.18), Inches(y), Inches(width - 0.36), Inches(max(0.4, height - (y - top) - 0.12)))
        tf_b = tb_b.text_frame
        tf_b.word_wrap = True
        p = tf_b.paragraphs[0]
        r = p.add_run()
        r.text = body
        r.font.name = FONT_BODY
        r.font.size = Pt(11.5)
        r.font.color.rgb = C_MUTED


def add_table(slide, left, top, width, height, headers, rows, highlight_row=None):
    table_shape = slide.shapes.add_table(len(rows) + 1, len(headers), Inches(left), Inches(top), Inches(width), Inches(height))
    table = table_shape.table
    for c_idx, h in enumerate(headers):
        cell = table.cell(0, c_idx)
        cell.fill.solid()
        cell.fill.fore_color.rgb = C_SOFT
        cell.vertical_anchor = MSO_ANCHOR.MIDDLE
        p = cell.text_frame.paragraphs[0]
        p.alignment = PP_ALIGN.RIGHT if c_idx >= 2 else PP_ALIGN.LEFT
        r = p.add_run()
        r.text = h
        r.font.name = FONT_HEAD
        r.font.size = Pt(10.5)
        r.font.bold = True
        r.font.color.rgb = C_INK

    for r_idx, row in enumerate(rows):
        is_hl = (highlight_row is not None and r_idx == highlight_row)
        for c_idx, val in enumerate(row):
            cell = table.cell(r_idx + 1, c_idx)
            cell.fill.solid()
            cell.fill.fore_color.rgb = C_TEAL_SOFT if is_hl else C_WHITE
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            p = cell.text_frame.paragraphs[0]
            p.alignment = PP_ALIGN.RIGHT if c_idx >= 2 else PP_ALIGN.LEFT
            r = p.add_run()
            r.text = str(val)
            r.font.name = FONT_MONO if c_idx >= 2 else FONT_BODY
            r.font.size = Pt(10.5)
            r.font.bold = is_hl or (c_idx == 0)
            r.font.color.rgb = C_TEAL if (is_hl and c_idx >= 2) else C_INK


def main():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    # SLIDE 1 — Cover
    s1 = new_slide(prs, "Xin chào Ban Giám khảo. Hôm nay nhóm xin giới thiệu MuleHunter AI — hệ thống AI kết hợp đồ thị dòng tiền giúp ví điện tử và ngân hàng phát hiện chính xác các ổ rửa tiền đa tầng, giảm tối đa báo động giả và tự động lập hồ sơ STR chuẩn SIMO.")
    pil = s1.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.65), Inches(1.15), Inches(3.7), Inches(0.36))
    pil.adjustments[0] = 0.5
    pil.fill.solid(); pil.fill.fore_color.rgb = C_TEAL_SOFT; pil.line.fill.background()
    r = pil.text_frame.paragraphs[0].add_run()
    r.text = "MoMo Talent · Anti-Money Laundering AI"
    r.font.name = FONT_HEAD; r.font.size = Pt(11); r.font.bold = True; r.font.color.rgb = C_TEAL

    tb = s1.shapes.add_textbox(Inches(0.65), Inches(1.7), Inches(5.6), Inches(1.1))
    p = tb.text_frame.paragraphs[0]
    r1 = p.add_run(); r1.text = "MuleHunter "; r1.font.name = FONT_HEAD; r1.font.size = Pt(46); r1.font.bold = True; r1.font.color.rgb = C_INK
    r2 = p.add_run(); r2.text = "AI"; r2.font.name = FONT_HEAD; r2.font.size = Pt(46); r2.font.bold = True; r2.font.color.rgb = C_TEAL

    tb_sub = s1.shapes.add_textbox(Inches(0.65), Inches(2.85), Inches(5.4), Inches(1.3))
    tf_sub = tb_sub.text_frame; tf_sub.word_wrap = True
    rs = tf_sub.paragraphs[0].add_run()
    rs.text = "Hệ thống Phát hiện Ổ rửa tiền & Tài khoản trung gian đa ngân hàng bằng Calibrated Soft Vote + Truy vết Đồ thị 3 tầng."
    rs.font.name = FONT_BODY; rs.font.size = Pt(16); rs.font.color.rgb = C_MUTED

    add_card(s1, 0.65, 4.55, 1.7, 1.15, title="", body="Test ROC-AUC", big_stat="0.9913", stat_color=C_TEAL)
    add_card(s1, 2.5, 4.55, 1.7, 1.15, title="", body="Val Precision", big_stat="97,4%", stat_color=C_TEAL)
    add_card(s1, 4.35, 4.55, 1.7, 1.15, title="", body="Ca mù (0 FP)", big_stat="14 / 14", stat_color=C_RED)

    if (ASSETS / "demo_graph_14_14.png").exists():
        frame = s1.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(6.35), Inches(1.05), Inches(6.35), Inches(5.1))
        frame.adjustments[0] = 0.03; frame.fill.solid(); frame.fill.fore_color.rgb = C_WHITE; frame.line.color.rgb = C_BORDER
        s1.shapes.add_picture(str(ASSETS / "demo_graph_14_14.png"), Inches(6.48), Inches(1.22), width=Inches(6.08))
    add_footer(s1, 1, "MuleHunter AI — Batch EOD & Graph AML Workbench")

    # SLIDE 2 — Pain Point
    s2 = new_slide(prs, "Trong thực tế chống rửa tiền tại Việt Nam, tội phạm chia nhỏ giao dịch dưới ngưỡng 400 triệu VNĐ, gom tiền nhiều ngày rồi tẩu tán chớp nhoáng. Các bộ luật tĩnh hiện tại hoặc bỏ sót, hoặc sinh hàng nghìn báo động giả mỗi ngày.")
    add_header(s2, "01 · Bài toán thực tế", "Rửa tiền qua Tài khoản trung gian (Mule) & Nỗi đau đội AML", "Chiêu thức chia nhỏ dưới ngưỡng 400 triệu VNĐ (Structuring) + tẩu tán đa ngân hàng làm tê liệt hệ thống Rule-based.", 2)
    add_card(s2, 0.6, 1.85, 3.85, 2.4, title="Nạp lẻ từ nhiều nguồn", body="10+ tài khoản khác ngân hàng chuyển rải rác trong 3–4 ngày, giữ dưới ngưỡng báo cáo 400 triệu VNĐ để né kiểm soát.", accent=C_AMBER, badge="Giai đoạn 1 · Fan-in", badge_bg=C_AMBER_SOFT, badge_fg=C_AMBER)
    add_card(s2, 4.74, 1.85, 3.85, 2.4, title="Chuyển tiếp siêu tốc", body="Tài khoản trung gian giữ tiền rất ngắn rồi tẩu tán chỉ sau 1–5 phút, khớp 90–98% số tiền vừa nhận (Pass-through).", accent=C_RED, badge="Giai đoạn 2 · Tâm ổ Mule", badge_bg=C_RED_SOFT, badge_fg=C_RED)
    add_card(s2, 8.88, 1.85, 3.85, 2.4, title="Phân tán đa ngân hàng", body="Chia dòng tiền ra nhiều ngân hàng đích & đổi ngoại tệ để xóa dấu vết trước khi đội Tuân thủ kịp xử lý.", accent=C_TEAL, badge="Giai đoạn 3 · Fan-out")
    add_card(s2, 0.6, 4.55, 5.9, 2.0, title="Hệ thống Rule-based bị quá tải (Alert Fatigue)", body="Đặt ngưỡng cứng quá chặt thì bỏ sót đường dây; nới lỏng thì sinh hàng chục nghìn báo động giả (False Positives) mỗi ngày.")
    add_card(s2, 6.83, 4.55, 5.9, 2.0, title="Điều tra & lập hồ sơ STR thủ công chậm chạp", body="Chuyên viên phải ghép từng dòng sao kê Excel thủ công để dựng đủ mắt xích trước khi nộp báo cáo giao dịch đáng ngờ lên SIMO.")

    # SLIDE 3 — Challenges
    s3 = new_slide(prs, "Trên tập chuẩn IBM AML hơn 5 triệu giao dịch, cứ gần 1.000 giao dịch mới có 1 giao dịch rửa tiền. Khó hơn nữa là giai đoạn đầu gom tiền trông giống hệt giao dịch thường và rất dễ dính bẫy rò rỉ dữ liệu tương lai.")
    add_header(s3, "02 · Thách thức cốt lõi", "Vì sao các mô hình AI thông thường dễ thất bại?", "Kiểm chứng trên tập chuẩn quốc tế IBM AML HI-Small_Trans.csv (5,08 triệu giao dịch).", 3)
    add_card(s3, 0.6, 1.95, 3.85, 4.55, title="Mất cân bằng cực đoan (0,102%)", body="5.078.345 giao dịch nhưng chỉ có 5.177 ca rửa tiền.\n\nTruyền thẳng scale_pos_weight quá lớn làm cây GBDT nổ gradient (LightGBM chết ở cây 0) hoặc ép xác suất dồn cục sát 1.0.", accent=C_RED, big_stat="1 : 980", stat_color=C_RED)
    add_card(s3, 4.74, 1.95, 3.85, 4.55, title="Giai đoạn \"ủ mồi\" ngụy trang", body="Khi tài khoản Mule mới đứng yên nhận tiền lẻ tẻ và chưa tẩu tán ra ngoài, từng lệnh riêng lẻ trông giống hệt khách hàng thanh toán bình thường.\n\nÉp AI gắn cờ ngày đầu sẽ nổ bão báo động giả.", accent=C_AMBER, big_stat="3–4 ngày", stat_color=C_AMBER)
    add_card(s3, 8.88, 1.95, 3.85, 4.55, title="Bẫy rò rỉ tương lai (Leakage)", body="Chia tập ngẫu nhiên hoặc để đặc trưng nhìn trộm ngày hôm sau sẽ cho điểm ảo trên giấy nhưng sụp đổ hoàn toàn khi vận hành thật theo từng ngày.", accent=C_TEAL, big_stat="0%", stat_color=C_TEAL)

    # SLIDE 4 — Architecture
    s4 = new_slide(prs, "MuleHunter AI thiết kế kiến trúc 2 tốc độ: nhánh Real-Time chặn giao dịch tức thời và trọng tâm hôm nay là Batch EOD Workbench quét cuối ngày, dựng sơ đồ ổ rửa tiền và xuất hồ sơ STR.")
    add_header(s4, "03 · Kiến trúc giải pháp", "Kiến trúc Phòng thủ 2 Tốc độ — Trọng tâm Batch EOD Workbench", "Kết hợp giám sát tức thời với đối soát sâu cuối ngày, biến file log CSV thành sơ đồ ổ rửa tiền & hồ sơ STR.", 4)
    add_card(s4, 0.6, 1.85, 5.9, 2.05, title="Chặn giao dịch tức thời (54 đặc trưng)", body="100% nhân quả theo thời gian thực (0% nhìn tương lai).\nBenchmark HI-Small: ROC-AUC 0,9937 · PR-AUC 0,7961 · F1 0,7769.", badge="Luồng A · Real-Time Guard")
    add_card(s4, 6.83, 1.85, 5.9, 2.05, title="Đối soát cuối ngày & Dựng ổ (60 đặc trưng)", body="Chạy cuối ngày sau khi chốt sổ, quét ngược luồng tiền trong ngày, dựng đồ thị ổ rửa tiền tương tác và xuất hồ sơ STR chuẩn SIMO.", bg_color=C_TEAL_SOFT, badge="Luồng B · Batch EOD Workbench (Demo)")
    steps = [
        ("1. Nạp Log EOD", "CSV Core Banking / MoMo (đa tiền tệ)"),
        ("2. 60 Đặc trưng", "USD + GFP + Var(TS) + EOD Reverse"),
        ("3. Calibrated AI", "50% XGBoost + 50% LightGBM (OOF)"),
        ("4. Truy vết 3 tầng", "Trực tiếp · Liên đới · Truy ngược · +1 hop"),
        ("5. Đồ thị & STR", "Tua dòng tiền · Khoanh vùng · SIMO"),
    ]
    for i, (st_t, st_b) in enumerate(steps):
        add_card(s4, 0.6 + i * 2.48, 4.3, 2.28, 2.15, title=st_t, body=st_b, accent=C_TEAL if i == 4 else None, bg_color=C_TEAL_SOFT if i == 4 else C_WHITE)

    # SLIDE 5 — 60 Features
    s5 = new_slide(prs, "Sức mạnh của hệ thống đến từ 60 đặc trưng: chuẩn hóa USD, hồ sơ đồ thị tích lũy + cửa sổ 1 giờ, phương sai thời gian Welford từ nghiên cứu IBM ICAIF 2024 và 10 đặc trưng quét ngược trong cùng ngày EOD.")
    add_header(s5, "04 · Kỹ nghệ Đặc trưng", "60 Đặc trưng Đồ thị & Hành vi — 0% rò rỉ xuyên ngày", "Thiết kế riêng cho bài toán tài khoản trung gian đa ngân hàng theo chuẩn nghiên cứu IBM ICAIF 2024.", 5)
    add_card(s5, 0.6, 1.95, 2.88, 4.5, title="Chuẩn hóa USD & Ngữ cảnh", body="Quy đổi toàn bộ giao dịch (VND, EUR, USD, JPY...) về USD, xóa nhiễu tỷ giá, mã hóa chu kỳ giờ sin/cos và kênh chuyển tiền.", accent=C_TEAL, big_stat="12", stat_color=C_TEAL)
    add_card(s5, 3.68, 1.95, 2.88, 4.5, title="Đồ thị tích lũy & Cửa sổ 1h", body="Đếm bậc gom Fan-in, bậc tán Fan-out, tốc độ dồn dập trong 1h, chu kỳ đảo chiều 2 bước và tỷ lệ khớp Pass-through.", accent=C_TEAL, big_stat="32", stat_color=C_TEAL)
    add_card(s5, 6.76, 1.95, 2.88, 4.5, title="Welford Var(TS) (IBM 2024)", body="Tính trực tuyến phương sai dấu thời gian O(1) và tỷ trọng giá trị giao dịch trên tổng dòng tiền — bắt nhịp bất thường của bot/mule.", accent=C_INDIGO, big_stat="6", stat_color=C_INDIGO)
    add_card(s5, 9.84, 1.95, 2.88, 4.5, title="Quét ngược trong ngày EOD", body="Chỉ quét đến 23:59 cùng ngày để kiểm tra tài khoản đích có tẩu tán ngay sau khi nhận không — tuyệt đối 0% nhìn sang ngày mai.", accent=C_AMBER, big_stat="10", stat_color=C_AMBER)

    # SLIDE 6 — Model Selection
    s6 = new_slide(prs, "Nhóm xây dựng khung thử nghiệm cắt trọn ngày, tách riêng model_select khỏi val, chạy 3-fold OOF hiệu chuẩn xác suất và đấu loại 55 tổ hợp từ 4 dòng mô hình. Calibrated Soft Vote 50% XGBoost + 50% LightGBM thắng tuyệt đối.")
    add_header(s6, "05 · Thực nghiệm & Chọn mô hình", "Đấu loại 4 Mô hình độc lập & 55 Tổ hợp Ensemble (HI-Small)", "Cắt trọn ngày: Train (01–06/09) · Model Select (07/09) · Val (08/09) · Test (09–18/09) + 3-fold Temporal OOF.", 6)
    if (ASSETS / "pr_curves_kwan_exp.png").exists():
        frame6 = s6.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.6), Inches(1.8), Inches(6.6), Inches(4.85))
        frame6.adjustments[0] = 0.03; frame6.fill.solid(); frame6.fill.fore_color.rgb = C_WHITE; frame6.line.color.rgb = C_BORDER
        s6.shapes.add_picture(str(ASSETS / "pr_curves_kwan_exp.png"), Inches(0.72), Inches(1.92), width=Inches(6.35))
    add_card(s6, 7.45, 1.8, 5.28, 1.65, title="Calibrated Soft Vote (50% XGB + 50% LGB)", body="Hiệu chuẩn Sigmoid Calibration trên 3-fold OOF → xác suất đầu ra trung thực, ngưỡng chọn 100% trên Val.", bg_color=C_TEAL_SOFT, badge="Quán quân #1 trên cả Val & Test")
    add_table(
        s6, 7.45, 3.62, 5.28, 3.0,
        ["Mô hình (1-Pass)", "Val PR", "Test PR", "Test F1"],
        [
            ["Calibrated XGB + LGB", "0.6650", "0.7661", "0.7459"],
            ["XGBoost đơn", "0.6607", "0.7626", "0.7408"],
            ["LightGBM đơn", "0.6585", "0.7602", "0.7361"],
            ["CatBoost đơn", "0.6217", "0.7408", "0.7067"],
            ["GraphSAGE (GNN)", "0.5015", "0.6534", "0.6047"],
        ],
        highlight_row=0,
    )

    # SLIDE 7 — 3-Tier Tracing
    s7 = new_slide(prs, "Để giải bài toán giai đoạn gom tiền im ắng mà không nổ báo động giả, MuleHunter dùng cơ chế 3 tầng: Tầng 1 bắt cực chặt tâm ổ; Tầng 2 mở rộng liên đới 24h và lội ngược sao kê lịch sử; Tầng 3 cho điều tra viên mở +1 hop bằng 1 cú click.")
    add_header(s7, "06 · Đột phá Nghiệp vụ", "Cơ chế Truy vết 3 Tầng: Giải bài toán \"gom tiền im ắng\"", "Không ép AI đoán mò ngày đầu — khóa chính xác tâm ổ rồi truy vết hai chiều theo đồ thị giao dịch.", 7)
    tiers = [
        (C_TEAL, "Tầng 1 · Phát hiện trực tiếp (Seed — Risk ≥ 0.3346)", "AI tự bắt độc lập các giao dịch tẩu tán rõ rệt nhất (Val Precision 97,4%) để chỉ điểm đúng tài khoản tâm ổ với gần như 0 báo động giả.", C_WHITE),
        (C_AMBER, "Tầng 2A · Mở rộng liên đới 24h (Graph 2-Pass — Risk ≥ 0.0500)", "Tự động kéo các nhánh ngụy trang diễn ra cùng ngày hoặc 24h kế tiếp quanh tài khoản tâm ổ (chặn super-node ≤ 80 đối tác).", C_WHITE),
        (C_INDIGO, "Tầng 2B · Truy ngược sao kê lịch sử (Back-Tracing — Risk ≥ 0.0300)", "Sau khi khóa tâm ổ, tự động lội ngược sao kê các ngày trước để gom đủ các lệnh nạp tiền bẩn vào hồ sơ STR (bỏ self-loop).", C_WHITE),
        (C_SLATE, "Tầng 3 · Mở rộng sao kê +1 hop (Nút bật/tắt của Điều tra viên)", "Hiển thị mờ các giao dịch điểm thấp nối trực tiếp vào tâm ổ để điều tra viên tự đối chiếu bằng mắt, phủ trọn 100% đường dây.", C_SOFT),
    ]
    for idx_t, (col, tt, tb_txt, bgc) in enumerate(tiers):
        y_t = 1.85 + idx_t * 1.22
        add_card(s7, 0.6, y_t, 12.13, 1.06, title=tt, body=tb_txt, accent=col, bg_color=bgc)

    # SLIDE 8 — Benchmark
    s8 = new_slide(prs, "Kết quả kiểm chứng trung thực trên 863.900 giao dịch Test cắt trọn ngày: Graph 2-Pass nâng F1 lên 0,7894 với ROC-AUC 0,9913, và trên tập Validation gần nửa triệu dòng chỉ có 8 báo động giả (Precision 97,4%).")
    add_header(s8, "07 · Kết quả Kiểm chứng", "Benchmark minh bạch trên 863.900 giao dịch Test (HI-Small)", "Báo cáo trung thực cả toàn bộ Test lẫn tách riêng 2 ngày đại diện (≥ 1.000 dòng/ngày).", 8)
    add_table(
        s8, 0.6, 1.85, 12.13, 2.35,
        ["Tập đánh giá (cắt trọn ngày)", "Chế độ", "Precision", "Recall", "F1-Score", "TP / FP", "ROC / PR-AUC"],
        [
            ["Validation (482.773 GD)", "1-Pass → 2-Pass", "95,5% → 97,4%", "54,5% → 55,8%", "0.6942 → 0.7099", "301 / 8", "0.9900 / 0.6650"],
            ["Test — 2 ngày đại diện (862.792 GD)", "1-Pass → 2-Pass", "74,4% → 78,0%", "52,3% → 55,6%", "0.6143 → 0.6496", "532 / 150", "0.9855 / 0.6034"],
            ["Test — Toàn bộ 10 ngày (863.900 GD)", "1-Pass → 2-Pass", "86,0% → 88,2%", "65,9% → 71,4%", "0.7459 → 0.7894", "1.151 / 154", "0.9913 / 0.7661"],
        ],
        highlight_row=2,
    )
    add_card(s8, 0.6, 4.5, 3.85, 2.1, title="Bước nhảy F1 từ Graph 2-Pass", body="Tăng đồng thời Precision (+2,2%) và Recall (+5,6%) — bắt thêm +90 ca thật và giảm -19 báo động giả.", accent=C_TEAL, big_stat="+4,35%", stat_color=C_TEAL)
    add_card(s8, 4.74, 4.5, 3.85, 2.1, title="Giao dịch sạch đi qua êm", body="Chỉ 154 FP trên 862.289 giao dịch sạch của toàn Test (và chỉ 8 FP trên nửa triệu dòng Validation).", accent=C_TEAL, big_stat="99,98%", stat_color=C_TEAL)
    add_card(s8, 8.88, 4.5, 3.85, 2.1, title="Tốc độ thực đo trên CPU", body="Chạy thật đồng thời XGBoost + 1.491 cây LightGBM trên file mù 1.730 dòng chỉ mất 312 ms.", accent=C_INDIGO, big_stat="0,31 giây", stat_color=C_INDIGO)

    # SLIDE 9 — Live Demo
    s9 = new_slide(prs, "Trình diễn trực tiếp web MuleHunter EOD với file test mù 1.730 giao dịch (ẩn 1 ổ 14 GD / 15 TK): quét 312 ms bắt 10/14 với 0 FP; bấm Mở rộng sao kê (+4 GD) phủ trọn 14/14; Tua dòng tiền rồi Xuất hồ sơ STR chuẩn SIMO.")
    add_header(s9, "08 · Live / Video Demo sản phẩm", "Kiểm thử mù thực tế: Phủ trọn 14/14 giao dịch rửa tiền (0 FP)", "File test mù test_1_case_upload.csv (1.730 GD, xóa sạch cột nhãn) — ẩn 1 ổ rửa tiền thật gồm 14 GD / 15 TK.", 9)
    if (ASSETS / "demo_graph_14_14.png").exists():
        frame9 = s9.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.6), Inches(1.8), Inches(6.95), Inches(4.9))
        frame9.adjustments[0] = 0.03; frame9.fill.solid(); frame9.fill.fore_color.rgb = C_WHITE; frame9.line.color.rgb = C_BORDER
        s9.shapes.add_picture(str(ASSETS / "demo_graph_14_14.png"), Inches(0.72), Inches(1.94), width=Inches(6.7))
    demo_steps = [
        ("1. Kéo thả file CSV mù (0:00–0:20)", "Quét 1.730 GD trong 312 ms → bắt tự động 10/14 (4 trực tiếp · 2 liên đới · 4 truy ngược), 0 báo động giả."),
        ("2. Mở sơ đồ #AML-804 (0:20–0:50)", "Chỉ đích danh tâm ổ STB:801F05EF0 (Risk 0,99). Bấm + Mở rộng sao kê (+4 GD) → phủ trọn 14/14."),
        ("3. Tua dòng tiền & Giải thích (0:50–1:25)", "Xem trực quan 10 nguồn nạp âm thầm (05–09/09) rồi tẩu tán ra 4 ngân hàng đích, kèm lý do tiếng Việt."),
        ("4. Khoanh vùng & Xuất STR (1:25–2:00)", "Tạm khóa cụm và tải file STR_AML-804.json nộp Cục Phòng chống rửa tiền / SIMO."),
    ]
    for i, (dt, db) in enumerate(demo_steps):
        add_card(s9, 7.8, 1.8 + i * 1.24, 4.93, 1.1, title=dt, body=db)

    # SLIDE 10 — Business Impact
    s10 = new_slide(prs, "Giá trị vận hành cho MoMo và ngân hàng: giảm hơn 99% khối lượng lọc tay, rút ngắn điều tra từ giờ xuống giây, giải thích tiếng Việt minh bạch cho kiểm toán và xuất tự động hồ sơ STR chuẩn SIMO.")
    add_header(s10, "09 · Giá trị Vận hành", "Tác động thực tiễn cho đội Tuân thủ (Compliance) & Risk Ops", "Thiết kế hướng tới quy trình nghiệp vụ thực tế của Ví điện tử & Ngân hàng Việt Nam.", 10)
    add_card(s10, 0.6, 1.9, 5.9, 2.2, title="1. Giảm >99% khối lượng rà soát thủ công", body="Lọc sạch 99,98% giao dịch bình thường và tự động gom toàn bộ mắt xích nghi vấn thành từng cụm vụ án (Rings) xếp hạng theo mức độ rủi ro.", accent=C_TEAL)
    add_card(s10, 6.83, 1.9, 5.9, 2.2, title="2. Rút ngắn điều tra từ hàng giờ xuống vài giây", body="Sơ đồ dòng tiền tương tác + Tua theo thời gian + Mở rộng sao kê +1 hop dựng trọn bức tranh 1 ổ rửa tiền mà không cần ghép Excel thủ công.", accent=C_TEAL)
    add_card(s10, 0.6, 4.4, 5.9, 2.2, title="3. Giải thích minh bạch (Explainable AI)", body="Mỗi giao dịch gắn cờ đều có lý do tiếng Việt cụ thể (Khớp % Pass-through, Fan-in/Fan-out, truy ngược sao kê) phục vụ giải trình kiểm toán.", accent=C_INDIGO)
    add_card(s10, 6.83, 4.4, 5.9, 2.2, title="4. Tự động hóa Hồ sơ STR chuẩn SIMO", body="Đóng gói tức thời danh sách tài khoản, dòng tiền, mốc thời gian và bằng chứng AI thành file JSON sẵn sàng nộp Cục Phòng chống rửa tiền.", accent=C_AMBER)

    # SLIDE 11 — Roadmap & Closing
    s11 = new_slide(prs, "Lộ trình Production gồm 3 bước: tích hợp đồ thị thiết bị/IP/eKYC đặc thù MoMo, vận hành song song Real-Time + Batch EOD, và học liên tục từ phản hồi Compliance. MuleHunter AI — Không chỉ chấm điểm từng giao dịch lẻ, mà vạch trần trọn vẹn cả ổ rửa tiền. Xin cảm ơn Ban Giám khảo!")
    add_header(s11, "10 · Lộ trình Mở rộng", "Lộ trình Production & Tích hợp hệ sinh thái MoMo", "", 11)
    add_card(s11, 0.6, 1.65, 3.85, 3.05, title="Tích hợp Device · IP · eKYC", body="Nối thêm cạnh dùng chung thiết bị, địa chỉ IP, tài khoản mới mở KYC để phát hiện ngay các ổ tài khoản ảo từ khi chưa có dòng tiền lớn.", accent=C_TEAL, badge="Bước 1 · Làm giàu Đồ thị")
    add_card(s11, 4.74, 1.65, 3.85, 3.05, title="Real-Time + Batch EOD", body="Chặn tức thì lệnh tẩu tán nguy cấp bằng nhánh Real-Time (54f), đồng thời chạy đối soát sâu cuối ngày bằng Batch EOD (60f + Truy vết 3 tầng).", accent=C_INDIGO, badge="Bước 2 · Vận hành Song song", badge_bg=C_INDIGO_SOFT, badge_fg=C_INDIGO)
    add_card(s11, 8.88, 1.65, 3.85, 3.05, title="Học liên tục từ Hồ sơ STR", body="Đưa nhãn xác nhận từ chuyên viên Compliance quay lại hiệu chuẩn ngưỡng và huấn luyện định kỳ để thích ứng với thủ đoạn rửa tiền mới.", accent=C_AMBER, badge="Bước 3 · Human-in-the-Loop", badge_bg=C_AMBER_SOFT, badge_fg=C_AMBER)
    add_card(s11, 0.6, 5.05, 12.13, 1.55, title="\"MuleHunter AI — Không chỉ chấm điểm từng giao dịch lẻ, mà vạch trần trọn vẹn cả ổ rửa tiền.\"", body="Xin cảm ơn Ban Giám khảo — Sẵn sàng trả lời Q&A!", bg_color=C_TEAL_SOFT)

    prs.save(str(OUT_PPTX))
    print(f"Saved PowerPoint deck: {OUT_PPTX} ({OUT_PPTX.stat().st_size:,} bytes, {len(prs.slides)} slides)")


if __name__ == "__main__":
    main()
