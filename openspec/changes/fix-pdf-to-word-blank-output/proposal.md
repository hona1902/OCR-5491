## Why

Khi sử dụng tính năng PDF to Word với Custom API settings (ví dụ: `http://proxy.5491.io.vn/v1/chat/completions`, model `gemini-3.1-pro-high`), file Word được tạo ra bị trắng hoàn toàn không có dữ liệu. Nguyên nhân gốc rễ nằm ở 2 vấn đề trong server-side code và client-side request format:

1. **Logic bug trong `server.ts`**: Dòng 106 có điều kiện `!extractedText && extractedText !== ''` luôn trả về `false` khi `extractedText` là chuỗi rỗng (`''`), vì `!'' = true` nhưng `'' !== ''` = `false`. Điều này khiến chuỗi rỗng được coi là hợp lệ và trả về cho client mà không có cảnh báo lỗi.

2. **Request format không tương thích**: Client gửi PDF dưới dạng `image_url` (`data:application/pdf;base64,...`), nhưng nhiều proxy API tương thích OpenAI chỉ hỗ trợ image types (jpeg, png, webp) chứ không hỗ trợ `application/pdf` trong trường `image_url`. Kết quả là model nhận được nội dung nhưng không thể đọc → trả về text rỗng.

## What Changes

- **Sửa logic kiểm tra empty response** trong `server.ts`: sửa điều kiện check `extractedText` rỗng để phát hiện và báo lỗi chính xác khi API trả về response rỗng.
- **Thêm logging debug** để in ra response structure từ custom API, giúp chẩn đoán nhanh hơn.
- **Thêm cảnh báo cho user** khi response trả về rỗng, gợi ý kiểm tra model/API URL có hỗ trợ PDF hay không.

## Capabilities

### New Capabilities
- `custom-api-pdf-validation`: Xử lý validation và error handling khi custom API trả về response rỗng hoặc không hỗ trợ PDF input.

### Modified Capabilities
_Không có capability hiện tại nào cần thay đổi ở mức spec._

## Impact

- **`server.ts`**: Sửa logic kiểm tra empty response tại route `/api/generate` (vertex/custom API path).
- **`src/components/PdfToWord.tsx`**: Có thể cần thêm xử lý client-side khi nhận response rỗng.
- **Không có breaking changes.**
