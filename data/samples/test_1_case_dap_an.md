# Đáp án chuẩn — File test 1 case rửa tiền duy nhất (`test_1_case_upload.csv`)

- **File dùng để kéo-thả lên web:** `d:\Fintech\data\samples\test_1_case_upload.csv` *(đã xóa sạch cột `Is Laundering` để test mù 100%!)*
- **Tổng số dòng trong file test:** `1,730` giao dịch (trộn lẫn giao dịch sạch + **đúng 1 ổ rửa tiền thật duy nhất** trích từ tập Test IBM AML).
- **Số giao dịch rửa tiền thật trong ổ này:** **`14` giao dịch** (liên quan **`15` tài khoản**).

## Danh sách chi tiết các giao dịch ĐANG RỬA TIỀN (Ground Truth)

| # | Mã GD (`Transaction ID`) | Thời gian | Tài khoản gửi (`From`) | Tài khoản nhận (`To`) | Số tiền | Tiền tệ | Kênh |
| :-: | :--- | :--- | :--- | :--- | --: | :--- | :--- |
| 1 | `EOD-01302` | `2022/09/05 18:12` | `MB:80202B7A0` | `STB:801F05EF0` | 6,836.09 | Euro | ACH |
| 2 | `EOD-01525` | `2022/09/06 12:03` | `BIDV:800E604D0` | `STB:801F05EF0` | 1,531.62 | Euro | ACH |
| 3 | `EOD-01584` | `2022/09/06 15:21` | `SHB:800AA6350` | `STB:801F05EF0` | 3,158.67 | Euro | ACH |
| 4 | `EOD-01713` | `2022/09/07 02:38` | `MB:801ADF5B0` | `STB:801F05EF0` | 13,634.49 | Euro | ACH |
| 5 | `EOD-01843` | `2022/09/07 11:57` | `VCB:800F2EAC0` | `STB:801F05EF0` | 62,967,658.51 | Euro | ACH |
| 6 | `EOD-02053` | `2022/09/08 06:41` | `VCB:801EA4520` | `STB:801F05EF0` | 8,739.64 | Euro | ACH |
| 7 | `EOD-02068` | `2022/09/08 07:20` | `VIB:8001DB9C0` | `STB:801F05EF0` | 538.80 | Euro | ACH |
| 8 | `EOD-02090` | `2022/09/08 10:15` | `BIDV:800B9C510` | `STB:801F05EF0` | 4,158.91 | Euro | ACH |
| 9 | `EOD-02315` | `2022/09/09 02:04` | `VPB:801DB71F0` | `STB:801F05EF0` | 15,146.20 | Euro | ACH |
| 10 | `EOD-08667` | `2022/09/09 10:44` | `ACB:80083F9A0` | `STB:801F05EF0` | 13,930.60 | Euro | ACH |
| 11 | `EOD-08749` | `2022/09/09 13:25` | `STB:801F05EF0` | `VCB:801CD4740` | 5,134.86 | Euro | ACH |
| 12 | `EOD-08881` | `2022/09/09 19:20` | `STB:801F05EF0` | `HDB:8004FDA60` | 9,667,383.73 | Euro | ACH |
| 13 | `EOD-09103` | `2022/09/10 11:57` | `STB:801F05EF0` | `VIB:80016D280` | 12,104.04 | US Dollar | ACH |
| 14 | `EOD-09346` | `2022/09/13 05:30` | `STB:801F05EF0` | `VPB:801928EE0` | 3,676.61 | US Dollar | ACH |
