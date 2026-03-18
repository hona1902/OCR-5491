# Design: Test Connection Button

## Architecture

### Flow

```
User clicks "Test kết nối"
  → Frontend gọi POST /api/test-connection
    → Server gọi GET {apiUrl}/../../models (derive base URL from chat/completions URL)
    → Server trả về kết quả
  → Frontend hiển thị kết quả (thành công/thất bại)
```

### URL Derivation

API URL hiện tại luôn kết thúc bằng `/v1/chat/completions`. Ta cần derive base URL để gọi `GET /v1/models`:
- Input: `http://proxy.5491.io.vn/v1/chat/completions`
- Base: `http://proxy.5491.io.vn/v1/models`

Logic: replace `/chat/completions` bằng `/models` ở cuối URL.

## Components

### 1. Server endpoint: `POST /api/test-connection`

**Request body:**
```json
{
  "vertexApiUrl": "http://proxy.5491.io.vn/v1/chat/completions",
  "vertexApiKey": "sk-xxx"
}
```

**Logic:**
1. Derive models URL: `apiUrl.replace(/\/chat\/completions$/, '/models')`
2. Gọi `GET` đến models URL with Authorization header
3. Trả kết quả:

**Success response:**
```json
{
  "ok": true,
  "message": "Kết nối thành công!",
  "serverInfo": { "endpoints": [...], "message": "CLI Proxy API Server" }
}
```

**Error response:**
```json
{
  "ok": false,
  "error": "Không thể kết nối đến API server: Connection refused"
}
```

### 2. Frontend: Settings.tsx

- Thêm nút **"🔌 Test kết nối"** bên cạnh nút Save
- Khi click:
  - Hiển thị trạng thái loading (spinner)
  - Gọi `POST /api/test-connection`
  - Hiển thị kết quả ngay bên dưới nút:
    - ✅ Thành công: badge xanh với message
    - ❌ Thất bại: badge đỏ với error message
- Kết quả tự ẩn sau 10 giây hoặc khi nhấn nút test lại

### UI Mockup

```
[🔌 Test kết nối]  [💾 Save Settings]

✅ Kết nối thành công! Server: CLI Proxy API Server
   Endpoints: POST /v1/chat/completions, POST /v1/completions, GET /v1/models
```

hoặc khi lỗi:
```
[🔌 Test kết nối]  [💾 Save Settings]

❌ Không thể kết nối: Connection refused
```
