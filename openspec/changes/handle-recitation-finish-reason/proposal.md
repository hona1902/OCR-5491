## Why

Khi sử dụng PDF to Word qua CLIProxyAPI (`http://proxy.5491.io.vn/v1/chat/completions`, model `gemini-3.1-pro-high`), API trả về `content: null` với `finish_reason: "recitation"`. Điều này có nghĩa model phát hiện nội dung PDF là tài liệu có bản quyền và từ chối tái tạo (reproduce). Hiện tại app chỉ hiển thị thông báo lỗi chung "response rỗng" mà không giải thích lý do cụ thể.

Cần xử lý `finish_reason` không phải `"stop"` (ví dụ: `"recitation"`, `"safety"`, `"length"`) để đưa ra thông báo lỗi chính xác giúp user hiểu vấn đề và biết cách xử lý.

## What Changes

- **Thêm kiểm tra `finish_reason`** trước khi extract text: nếu `finish_reason` không phải `"stop"`, trả về error message cụ thể theo loại.
- **Xử lý `content: null`** riêng biệt với `content: ""` (empty string).
- **Error message chi tiết** cho từng loại `finish_reason`:
  - `recitation` → "Model từ chối tái tạo nội dung vì phát hiện tài liệu có bản quyền. Hãy thử model khác."
  - `safety` → "Model từ chối vì lý do an toàn nội dung."
  - `length` → "Nội dung quá dài, model bị cắt giữa chừng."
  - Khác → Thông báo chung kèm giá trị `finish_reason`.

## Capabilities

### New Capabilities
- `finish-reason-handling`: Xử lý các trường hợp `finish_reason` khác `"stop"` từ OpenAI-compatible API, với error message cụ thể cho từng loại.

### Modified Capabilities
_Không có._

## Impact

- **`server.ts`**: Thêm logic kiểm tra `finish_reason` trong block xử lý custom API response (trước khi extract text).
- **Không ảnh hưởng** đến Gemini API default path.
- **Không có breaking changes.**
