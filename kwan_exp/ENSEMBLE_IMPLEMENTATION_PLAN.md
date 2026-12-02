# Kế hoạch triển khai ensemble EOD

## Notebook triển khai

Triển khai trong `MuleHunter_AI_B_Batch_EOD_kwan.ipynb` trên toàn bộ `LI-Small_Trans.csv` (`MAX_ROWS=None`). Notebook chứa inline toàn bộ logic cần thiết để chạy trên Kaggle; không cần mang theo hoặc import `ensemble_utils.py`. Các phần legacy 2-pass thresholding và permutation diagnostic đã bỏ khỏi notebook để tránh trộn với thí nghiệm ensemble.

## Mục tiêu

Cập nhật `kwan_exp/MuleHunter_AI_B_Batch_EOD_kwan.ipynb` để huấn luyện và đánh giá độc lập bốn mô hình, sau đó so sánh ensemble của mọi tổ hợp 2, 3 và 4 mô hình:

- GFP + XGBoost
- GFP + CatBoost
- GFP + LightGBM
- GraphSAGE (GNN)

Các phương pháp ensemble:

1. Soft voting đều và soft voting có trọng số.
2. Calibrated weighted soft voting.
3. LogisticRegression stacking.
4. Rank averaging.

Không dùng LinearRegression thuần làm bộ phân loại vì đầu ra có thể nằm ngoài `[0, 1]`.

## Chia dữ liệu và tránh rò rỉ thời gian

- Sắp xếp dữ liệu theo thời gian và chia theo **ngày hoàn chỉnh**, không chia một ngày giữa các tập.
- Dùng các giai đoạn theo thứ tự thời gian: train, model-selection/early-stopping, validation, test. Tỷ lệ mục tiêu mặc định là 60% / 10% / 15% / 15% **số giao dịch**; chọn đồng thời các cut point cuối-ngày gần nhất với tỷ lệ tích lũy, có ràng buộc mỗi split chứa ít nhất một ngày và train có tối thiểu năm ngày để tạo ít nhất hai expanding-window OOF folds.
- In và lưu số dòng, tỷ lệ dòng thực đạt, positive count/prevalence, ngày đầu/cuối của từng split trước khi huấn luyện; không chia một ngày giữa các tập. OOF dùng tối đa ba expanding-window folds, bắt đầu sau ít nhất ba ngày train, và lưu riêng ngày/row count/positive count của từng fold.
- Lưu row count/positive prevalence cho từng ngày; đánh dấu ngày dưới 1,000 giao dịch là low-volume để không diễn giải AP/F1 từng ngày như metric ổn định.
- Test được chạy cho mọi candidate theo yêu cầu và được ghi rõ là `exploratory`; việc chọn mô hình sau khi xem test có nghĩa test không còn là đánh giá độc lập cuối cùng.
- Fit trọng số ensemble, calibrator và meta-model chỉ từ expanding-window train OOF; validation chỉ dùng để so sánh candidate và chọn threshold, không fit trọng số.
- Chọn threshold F1 trên validation, áp nguyên threshold đó lên test. Báo cáo thêm PR-AUC, F2, precision, recall, alert count và precision/recall tại top-K alert budgets 100/500/1,000 trong mỗi split; score ties tại K được tính theo kỳ vọng thay vì phụ thuộc thứ tự dòng.

## GNN và EOD context

- Khi chấm ngày D, graph message-passing của GNN chỉ dùng giao dịch đến hết ngày D-1; không đưa target edge hoặc giao dịch ngày tương lai vào graph. Graph history được cập nhật theo từng ngày.
- Feature của giao dịch mục tiêu vẫn được dùng để score edge.
- Các feature thống kê EOD cùng ngày được phép dùng trong chế độ EOD, nhưng phép tổng hợp theo ngày cần loại đóng góp của chính giao dịch mục tiêu.
- Huấn luyện/đánh giá theo các cửa sổ thời gian; tạo dự đoán ngoài mẫu cho các bước ensemble.

## Đánh giá tổ hợp

Bốn model có 11 tập con cần đánh giá: 6 cặp, 4 bộ ba và 1 tổ hợp đủ bốn model. Từng candidate được ghi nhận trên validation và test exploratory.

- Soft voting: đều và có trọng số.
- Calibrated soft voting: hiệu chuẩn từng base model rồi trộn.
- Logistic stacking: fit trên dự đoán OOF.
- Rank averaging: điểm thứ hạng; không diễn giải là xác suất.

Candidate/configuration và cách fit phải được ghi lại để tái lập. Nếu số candidate quá lớn, không được chọn candidate cuối chỉ dựa vào test rồi xem test score đó là unbiased.

## CSV đầu ra

1. `predictions_oof.csv`: `row_id`, `timestamp`, `day`, `fold`, `y_true`, bốn xác suất base model; dùng để fit/kiểm tra stacker và calibration.
2. `predictions_test.csv.gz`: `row_id`, `timestamp`, `day`, `y_true`, bốn xác suất base model và điểm/alert của toàn bộ candidate; gzip giảm dung lượng nhưng giữ nguyên các tổ hợp.
3. `metrics.csv`: `split`, `evaluation_role`, `candidate_id`, `model_or_method`, `model_subset`, `threshold_source_split`, `threshold`, `n_rows`, `n_positive`, `prevalence`, `roc_auc`, `pr_auc`, `precision`, `recall`, `f1`, `f2`, `composite_score_100`, `tp`, `fp`, `fn`, `tn`, `alert_count`, và precision/recall tại top-K alert budgets.
4. `ensemble_config.csv`: `candidate_id`, `method`, `model_subset`, `component`, `weight_or_coefficient`, `intercept`, `calibration_method`, `calibration_params`, `scaler_mean`, `scaler_scale`.
5. `daily_metrics.csv`: `day`, `date_utc`, `split`, `candidate_id`, `model_or_method`, `n_rows`, `low_volume_day`, `n_positive`, `pr_auc`, `precision`, `recall`, `f1`, `f2`, `alert_count`.
6. `threshold_analysis.csv`: `candidate_id`, `threshold`, `precision`, `recall`, `f1`, `f2`, `tp`, `fp`, `fn`, `tn`, `alert_count`, `selected`.
7. `feature_importance.csv`: `model`, `feature`, `importance_type`, `rank`, `importance`.

Prediction outputs use a stable `row_id`; do not export account identifiers. All candidate scores remain in the test prediction export, which is gzip-compressed (`.csv.gz`) to reduce storage without losing comparisons. The report JSON records the daily data profile and low-volume warnings.

## Phạm vi chỉnh sửa và xác minh

- Giữ nguyên các feature GFP hiện có, trừ chỉnh sửa cần thiết để thống kê EOD loại target transaction.
- Thêm LightGBM vào notebook và dependency phát triển tương ứng.
- Thay phần huấn luyện, ensemble, metrics và export trong `kwan_exp/MuleHunter_AI_B_Batch_EOD_kwan.ipynb` để tạo bốn model độc lập, candidate metrics trên val/test, cùng bảy CSV. Toàn bộ helper ensemble được nhúng trực tiếp vào notebook.
- Kiểm tra cú pháp từng code cell, cấu trúc notebook, tên/cột CSV và các phép tính ensemble trên dữ liệu synthetic nhỏ.
- Chạy notebook trên toàn bộ IBM AML chỉ khi các dependencies và dữ liệu thật đã sẵn sàng; test đó có thể cần Kaggle/GPU và thời gian đáng kể.
