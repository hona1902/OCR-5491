## 1. Sửa logic bug empty response trong server.ts

- [x] 1.1 Sửa điều kiện check `extractedText` rỗng tại dòng 106 trong `server.ts`: đổi `if (!extractedText && extractedText !== '')` thành `if (!extractedText || !extractedText.trim())`
- [x] 1.2 Cập nhật error message khi `extractedText` rỗng: bao gồm gợi ý model có thể không hỗ trợ PDF input, gợi ý thử model khác

## 2. Thêm debug logging

- [x] 2.1 Thêm `console.log` để log response data từ custom API (truncated tối đa 500 chars) trước khi extract text trong `server.ts`

## 3. Kiểm tra và test

- [ ] 3.1 Test với custom API settings (proxy URL, model `gemini-3.1-pro-high`, API key) để xác nhận error message hiển thị thay vì file Word trắng *(cần user test thủ công)*
- [ ] 3.2 Test với Gemini API (default path) để đảm bảo không bị ảnh hưởng bởi thay đổi *(cần user test thủ công)*

