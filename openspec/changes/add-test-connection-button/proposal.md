# Add Test Connection Button

## What

Thêm nút "Test kết nối" trong giao diện Settings để kiểm tra kết nối đến API server và xác nhận các model đã cấu hình có hoạt động không.

## Why

Hiện tại người dùng không biết API URL, API Key, hay tên model có đúng không cho đến khi thực sự convert PDF. Việc này gây lãng phí thời gian và khó debug khi cấu hình sai.

Nút test connection sẽ:
- Gọi `GET /v1/models` trên API server để kiểm tra kết nối cơ bản
- Hiển thị thông báo **thành công** (✅) hoặc **thất bại** (❌) rõ ràng
- Cho biết API server phản hồi chính xác

## Scope

- **In scope**: Nút test trong Settings UI, server-side proxy endpoint, thông báo kết quả
- **Out of scope**: Test thực tế từng model bằng cách gửi prompt (tốn token), kiểm tra quota/billing
