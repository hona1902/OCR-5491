## 1. Thêm logic kiểm tra finish_reason trong server.ts

- [x] 1.1 Thêm block kiểm tra `finish_reason` ngay sau khi vào branch `data.choices[0]`, trước khi check `message.content`. Nếu `finish_reason` không phải `"stop"` và `content` là null/rỗng, trả error message tương ứng.
- [x] 1.2 Implement error message mapping cho các `finish_reason`: `recitation`, `safety`, `length`, và unknown.
- [x] 1.3 Đối với `finish_reason: "length"` có partial content, vẫn sử dụng content và log cảnh báo.

## 2. Kiểm tra và test

- [ ] 2.1 Test lại với proxy API (`gemini-3.1-pro-high`) để xác nhận error message "recitation" hiển thị rõ ràng thay vì lỗi chung *(cần user test thủ công)*
