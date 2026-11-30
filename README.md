# QuizOnline

Website luyện thi trắc nghiệm online từ đề JSON do AI tạo — chạy hoàn toàn trên trình duyệt, deploy miễn phí bằng GitHub Pages.

**Demo:** https://hnd24.github.io/QuizOnline/

## Tính năng

- **2 chế độ**
  - **Thi**: tính giờ, tự nộp khi hết giờ, chỉ xem đáp án sau khi nộp.
  - **Luyện tập**: bật/tắt đồng hồ, tùy chọn hiện đáp án + giải thích ngay sau mỗi câu.
- **Chọn câu hỏi**: ngẫu nhiên N câu từ các mức độ đã chọn, hoặc chọn số câu theo từng mức (Cơ bản / Trung bình / Khó); trộn câu hỏi và đáp án.
- **3 loại câu**: 1 đáp án, nhiều đáp án (phải chọn đủ và đúng hết), Đúng/Sai.
- **Xem lại bài**: điểm, thống kê theo mức độ, lọc câu đúng/sai/bỏ trống/đánh dấu, giải thích từng câu, làm lại câu sai.
- **Nội dung phong phú**: Markdown, bảng, khối code có tô màu, công thức toán (KaTeX, hỗ trợ `$…$`, `$$…$$`, `\(…\)`, `\[…\]`), hình ảnh. KaTeX/highlight.js chỉ tải khi đề cần.
- **Lưu trữ cục bộ** (IndexedDB): đề đã tải lên, lịch sử làm bài, tự lưu bài đang làm dở.
- Giao diện **Sáng/Tối**, song ngữ **Việt/Anh**, responsive cho điện thoại, tablet, desktop. Phím tắt khi làm bài.

## Tạo đề bằng AI

1. Trên trang chủ bấm **Tải file mẫu** để lấy [`quiz-template.json`](public/quiz-template.json). File có sẵn mục `_instructions` mô tả đầy đủ quy định cho AI.
2. Gửi file mẫu cho ChatGPT / Claude / Gemini… kèm chủ đề, số câu, tỉ lệ mức độ mong muốn.
3. Lưu kết quả thành file `.json` rồi tải lên ở trang chủ (hoặc bấm **Dán JSON**).

Cấu trúc rút gọn:

```json
{
  "title": "Tên đề",
  "timeLimitMinutes": 30,
  "questions": [
    {
      "id": "q1",
      "type": "single",
      "difficulty": "easy",
      "question": "Nội dung (Markdown, $LaTeX$)",
      "options": [{ "id": "A", "text": "..." }, { "id": "B", "text": "..." }],
      "answer": "A",
      "explanation": "Giải thích"
    }
  ]
}
```

- `type`: `single` | `multiple` | `true_false`
- `difficulty`: `easy` | `medium` | `hard`
- `answer`: `"A"` (single) · `["A","C"]` (multiple) · `true`/`false` (true_false, không cần `options`)

## Phát triển

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests
npm run build    # output: dist/
```

Stack: React 19 + TypeScript + Vite + Tailwind CSS v4.

## Deploy

Mỗi lần push lên nhánh `main`, GitHub Actions (`.github/workflows/deploy.yml`) sẽ test, build và deploy lên GitHub Pages.
Lần đầu: vào **Settings → Pages → Source** chọn **GitHub Actions**.
