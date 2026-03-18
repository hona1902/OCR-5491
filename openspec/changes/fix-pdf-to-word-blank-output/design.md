## Context

Ứng dụng AI Document & Image Tools có tính năng PDF to Word, sử dụng AI model để trích xuất text từ PDF rồi tạo file `.docx`. Có 2 path:

1. **Default (Gemini API)**: Dùng `@google/genai` SDK, gửi PDF qua `inlineData` → hoạt động tốt.
2. **Custom API (Vertex/Proxy)**: Gửi PDF dưới dạng `image_url` trong OpenAI-compatible format đến proxy endpoint → **đang bị lỗi trả file Word trắng**.

Flow hiện tại (Custom API path):
```
Client (PdfToWord.tsx) 
  → POST /api/generate { useVertex: true, messages: [{ content: [{ type: 'image_url', image_url: { url: 'data:application/pdf;base64,...' } }] }] }
  → server.ts forwards to proxy API
  → Proxy API trả về response (có thể rỗng vì không đọc được PDF)
  → server.ts extract text nhưng BUG: empty string bypass kiểm tra lỗi
  → Client nhận text rỗng → Word file trắng
```

## Goals / Non-Goals

**Goals:**
- Sửa logic bug kiểm tra empty response trong `server.ts` để phát hiện và báo lỗi khi API trả về text rỗng
- Thêm logging server-side để debug response structure từ custom API
- Hiển thị thông báo lỗi rõ ràng cho user khi response rỗng, gợi ý nguyên nhân có thể

**Non-Goals:**
- Không thay đổi flow xử lý cho Gemini API (default path) - path này hoạt động tốt
- Không convert PDF sang image trước khi gửi tới custom API (quá phức tạp, nên để user tự chọn model hỗ trợ PDF)
- Không thay đổi cấu trúc UI component `PdfToWord.tsx`

## Decisions

### 1. Sửa điều kiện check empty text trong `server.ts`

**Quyết định**: Đổi dòng 106 từ `if (!extractedText && extractedText !== '')` thành `if (!extractedText)`.

**Lý do**: Điều kiện cũ luôn `false` khi `extractedText = ''` vì:
- `!'' = true`  
- `'' !== ''` = `false`
- `true && false` = `false`

Cần sửa thành `if (!extractedText)` để cover cả trường hợp empty string.

**Thay thế xem xét**: Có thể dùng `if (extractedText.trim().length === 0)` nhưng `!extractedText` đã đủ vì empty string là falsy.

### 2. Thêm logging debug cho response structure

**Quyết định**: Log toàn bộ response structure (truncated) từ custom API ra console trước khi extract text.

**Lý do**: Giúp developer nhanh chóng chẩn đoán khi model trả response format khác.

### 3. Error message gợi ý cho user

**Quyết định**: Khi `extractedText` rỗng, trả về error message gợi ý: model có thể không hỗ trợ PDF input, hãy thử model khác hoặc kiểm tra API URL.

**Lý do**: User cần biết vấn đề nằm ở đâu để tự khắc phục, thay vì nhận file Word trắng bí ẩn.

## Risks / Trade-offs

- **Risk**: Một số model thực sự trả về text rỗng hợp lệ (e.g., PDF rỗng) → **Mitigation**: Error message gợi ý nhưng không chặn hoàn toàn, chỉ cảnh báo.
- **Risk**: Log quá nhiều data lên console → **Mitigation**: Truncate response log tối đa 500 characters.
