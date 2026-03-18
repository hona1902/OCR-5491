## ADDED Requirements

### Requirement: Kiểm tra finish_reason trước khi extract text
Khi custom API trả về response với `finish_reason` khác `"stop"`, hệ thống PHẢI phát hiện và trả về error message cụ thể theo loại `finish_reason`.

#### Scenario: finish_reason là "recitation"
- **WHEN** custom API trả về `finish_reason: "recitation"` với `content: null`
- **THEN** server PHẢI trả về HTTP 500 với error message: "Model từ chối tái tạo nội dung vì phát hiện tài liệu có bản quyền (recitation). Hãy thử model khác."

#### Scenario: finish_reason là "safety"
- **WHEN** custom API trả về `finish_reason: "safety"`
- **THEN** server PHẢI trả về HTTP 500 với error message về lý do an toàn nội dung

#### Scenario: finish_reason là "length"
- **WHEN** custom API trả về `finish_reason: "length"` với content có nội dung
- **THEN** server PHẢI sử dụng content hiện có và log cảnh báo rằng response bị cắt

#### Scenario: finish_reason là "length" nhưng content null
- **WHEN** custom API trả về `finish_reason: "length"` với `content: null`
- **THEN** server PHẢI trả về HTTP 500 với error message gợi ý chia nhỏ file PDF

#### Scenario: finish_reason không xác định (không phải stop)
- **WHEN** custom API trả về `finish_reason` không phải `"stop"`, `"recitation"`, `"safety"`, `"length"`
- **THEN** server PHẢI trả về HTTP 500 với error message chung kèm giá trị `finish_reason`

#### Scenario: finish_reason là "stop" nhưng content null
- **WHEN** custom API trả về `finish_reason: "stop"` nhưng `content: null`
- **THEN** server PHẢI tiếp tục flow cũ (sẽ bị bắt bởi check empty text phía dưới)
