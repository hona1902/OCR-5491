## Context

Sau khi fix trước đó (change `fix-pdf-to-word-blank-output`), app đã có thể phát hiện response rỗng. Tuy nhiên, log thực tế từ CLIProxyAPI cho thấy vấn đề cụ thể hơn:

```json
{
  "choices": [{
    "message": { "content": null },
    "finish_reason": "recitation",
    "native_finish_reason": "recitation"
  }]
}
```

Model trả `content: null` (không phải empty string) và `finish_reason: "recitation"`. Hiện tại code chỉ check `if (message.content)` - `null` là falsy nên pass qua, rồi `extractedText` vẫn là `''`.

## Goals / Non-Goals

**Goals:**
- Kiểm tra `finish_reason` ngay sau khi parse response, trước khi extract text
- Đưa error message cụ thể cho `recitation`, `safety`, `length`
- Phân biệt `content: null` vs `content: ""` vs không có key `content`

**Non-Goals:**
- Không retry tự động với model khác
- Không thay đổi prompt để tránh recitation (đó là vấn đề của model)

## Decisions

### 1. Kiểm tra `finish_reason` trước khi extract text

**Quyết định**: Thêm block check `finish_reason` ngay sau khi vào branch `data.choices[0].message`, trước khi check `message.content`.

**Lý do**: `finish_reason` cho biết lý do model dừng — nếu không phải `"stop"` thì `content` có thể null hoặc không đầy đủ. Phát hiện sớm giúp đưa error message chính xác.

### 2. Error message mapping

| `finish_reason` | Error message |
|---|---|
| `recitation` | Model từ chối tái tạo nội dung vì phát hiện tài liệu có bản quyền. Hãy thử model khác. |
| `safety` | Model từ chối vì lý do an toàn nội dung. |
| `length` | Nội dung quá dài, response bị cắt. Thử chia nhỏ file PDF. |
| Khác (không phải `stop`) | Thông báo chung kèm giá trị `finish_reason`. |

### 3. Giữ `finish_reason: "stop"` nhưng `content: null` là error

**Quyết định**: Nếu `finish_reason === "stop"` nhưng `content` vẫn null, coi đó là lỗi API.

## Risks / Trade-offs

- **Risk**: Một số API không trả `finish_reason` → **Mitigation**: Chỉ check khi `finish_reason` tồn tại, nếu không có thì fallback về flow cũ.
- **Risk**: `finish_reason: "length"` có thể có partial content → **Mitigation**: Vẫn sử dụng content nếu có, chỉ cảnh báo.
