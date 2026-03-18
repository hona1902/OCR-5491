## ADDED Requirements

### Requirement: Empty response detection
Khi custom API trả về response mà không chứa text nội dung (empty string hoặc chỉ có whitespace), hệ thống PHẢI phát hiện và trả về error cho client thay vì trả về text rỗng.

#### Scenario: API trả về text rỗng
- **WHEN** custom API trả về response hợp lệ (status 200) nhưng trường text content là chuỗi rỗng `""`
- **THEN** server PHẢI trả về HTTP 500 với error message mô tả rằng API không trả về nội dung, kèm gợi ý kiểm tra model có hỗ trợ PDF hay không

#### Scenario: API trả về text chỉ chứa whitespace
- **WHEN** custom API trả về response hợp lệ (status 200) nhưng text content chỉ gồm whitespace
- **THEN** server PHẢI trả về HTTP 500 với error message tương tự

### Requirement: Debug logging cho custom API response
Server PHẢI log response structure (truncated) từ custom API để hỗ trợ chẩn đoán vấn đề.

#### Scenario: Log response từ custom API
- **WHEN** server nhận response từ custom API endpoint
- **THEN** server PHẢI log ra console response data (tối đa 500 characters) trước khi extract text

### Requirement: Error message gợi ý nguyên nhân
Khi response từ custom API rỗng, error message PHẢI bao gồm gợi ý nguyên nhân có thể và cách khắc phục.

#### Scenario: Hiển thị error message có gợi ý
- **WHEN** server phát hiện response rỗng từ custom API
- **THEN** error message PHẢI bao gồm: (1) thông báo API trả về response rỗng, (2) gợi ý model có thể không hỗ trợ PDF input, (3) gợi ý thử model khác hoặc kiểm tra API URL
