# Design: Per-Model Test Buttons

## Architecture

### Server: Sửa endpoint `POST /api/test-connection`

Thêm param `modelName` (optional). Nếu có, gửi 1 request nhỏ đến API để verify model tồn tại:
- Gọi chat completions API với prompt `"hi"` và `max_tokens: 1` (tiết kiệm token)
- Nếu response OK → model hoạt động
- Nếu lỗi → model không tồn tại hoặc không có quyền

Nếu không có `modelName`, test kết nối chung như trước (GET /v1/models).

### Frontend: Settings.tsx

Mỗi model field có nút "Test" nhỏ bên cạnh:

```
Model 1 (Primary)
[__gemini-3.1-pro________] [Test]   ← nút nhỏ, mặc định xám
                                      xanh lá khi OK, đỏ khi lỗi

Model 2 (Fallback)
[__gemini-2.5-pro________] [Test]   ← tương tự

Model 3 (Fallback)
[__gemini-2.0-flash______] [Test]   ← tương tự
```

### Trạng thái nút Test
- **Mặc định**: xám nhạt (`bg-slate-200`)
- **Đang test**: spinner, disabled
- **Thành công**: xanh lá (`bg-emerald-500 text-white`) — giữ màu
- **Thất bại**: đỏ (`bg-red-500 text-white`) — giữ màu
- Reset về mặc định khi user thay đổi model name hoặc API URL

### Bỏ nút "Test kết nối" chung
Nút chung sẽ được thay thế bằng các nút test riêng cho từng model.
