# Tasks

## 1. Server: Thêm endpoint POST /api/test-connection

**File**: `server.ts`

- [x] Thêm route `POST /api/test-connection` trong `startServer()`
- [x] Nhận `vertexApiUrl` và `vertexApiKey` từ request body
- [x] Derive models URL: `apiUrl.replace(/\/chat\/completions$/, '/models')`
- [x] Gọi `GET` đến models URL với Authorization header, timeout 10s
- [x] Trả về `{ ok: true, message, serverInfo }` hoặc `{ ok: false, error }`

## 2. Frontend: Thêm nút Test kết nối và hiển thị kết quả

**File**: `src/components/Settings.tsx`

- [x] Import thêm icon `Wifi`, `Loader2` từ lucide-react
- [x] Thêm state: `testResult`, `isTesting`
- [x] Thêm hàm `handleTestConnection`
- [x] Thêm nút "Test kết nối" bên cạnh nút Save
- [x] Hiển thị kết quả bên dưới: badge xanh (✅) hoặc đỏ (❌)
- [x] Auto-clear sau 10 giây
