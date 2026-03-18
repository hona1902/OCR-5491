# Tasks

## 1. Server: Sửa endpoint để hỗ trợ test model cụ thể

**File**: `server.ts`

- [x] Thêm param `modelName` vào `POST /api/test-connection`
- [x] Nếu có `modelName`: gửi chat completions request nhỏ (`"hi"`, `max_tokens: 1`) để verify model
- [x] Nếu không có `modelName`: giữ logic cũ (GET /v1/models)
- [x] Trả thêm `modelName` trong response để frontend biết

## 2. Frontend: Thay nút test chung bằng nút test riêng cho từng model

**File**: `src/components/Settings.tsx`

- [x] Bỏ nút "Test kết nối" chung
- [x] Thêm nút "Test" nhỏ bên cạnh mỗi input model (3 nút)
- [x] State riêng cho mỗi nút: `idle` | `testing` | `success` | `error`
- [x] Màu nút: xám (idle) → xanh lá (success) → đỏ (error)
- [x] Reset về idle khi user thay đổi model name hoặc API URL
