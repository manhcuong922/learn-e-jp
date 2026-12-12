# learn-e-jp — Học tiếng Nhật & tiếng Anh

Website học tiếng Nhật (N5 → N2) và tiếng Anh (IELTS 7.0) dựa trên bộ giáo trình trong `doc/`:
từ vựng Nhật – Anh – Việt, kanji, ngữ pháp có đối chiếu hai thứ tiếng, sách ngữ pháp theo chương,
flashcard ôn lặp ngắt quãng (SRS) và quiz trắc nghiệm.

Stack: Vite + React + TypeScript, Firebase (Hosting, Authentication, Firestore). Kế hoạch chi tiết: [PLAN.md](PLAN.md).

**3 chế độ (cặp ngôn ngữ)** chọn ở trang chủ hoặc thanh trên cùng: **Nhật – Việt**, **Anh – Việt**, **Anh – Nhật**.
Có romaji (bật/tắt được, tìm kiếm bằng romaji), ~3.600 từ tiếng Anh (Cơ bản → Nâng cao + IELTS),
**kế hoạch học** theo mục tiêu (JLPT N5–N2, tiếng Anh theo cấp, IELTS) với “Học hôm nay”, chuỗi ngày học,
lịch hoạt động 12 tuần và dự báo lịch ôn 7 ngày.
**Nhóm từ** (khối cụm từ: phrasal verbs, động từ bất quy tắc, cấu trúc học thuật, cụm trợ từ JP; bộ chuyên ngành),
**Đọc hiểu** (18 bài theo cấp, furigana, bấm từ tra nghĩa, câu hỏi, **độ phủ từ vựng** — mục tiêu ≥ 70%),
**Luyện nghe & phát âm**,
**Luyện tập** (ghép cặp, đúng/sai nhanh, gõ từ, điền vào câu, sắp xếp câu — nguồn là bất kỳ bộ ở Nhóm từ hoặc “Từ đã học”).
Khối cụm từ gồm cả collocation, thành ngữ, từ nối (EN) và mẫu câu giao tiếp, từ tượng thanh, thành ngữ 4 chữ, liên từ (JA) — ~815 cụm.

## Kiểm thử

```bash
npm test             # Vitest: SRS, nhật ký, kế hoạch, quiz, luyện nghe/phát âm, nhóm từ, đọc hiểu & độ phủ
npm run test:data    # Python: romaji, chọn từ tiếng Anh khớp IPA, cụm từ & kiểm tra bài đọc
```

## Chạy ở máy

```bash
npm install
npm run dev          # http://localhost:5173
```

Chưa cần key Firebase: web chạy ở **chế độ khách**, tiến độ lưu trong trình duyệt (localStorage).

## Cập nhật dữ liệu từ `doc/`

Khi sửa file Excel/Word trong `doc/`, chạy lại để sinh `public/data/`:

```bash
pip install openpyxl mammoth
npm run data
```

| Nguồn | Sinh ra |
|---|---|
| `Bộ dữ liệu học tiếng Nhật Anh Việt - N5 đến N2.xlsx` | `public/data/vocab/n5…n2.json`, `kanji.json`, `grammar-jp.json`, `ielts.json`, `english.json` (suy ra từ cột tiếng Anh), `summary.json` — kèm romaji |
| `Ngữ pháp tiếng Nhật toàn tập - N5 đến N3.docx` | `public/data/books/jp/` (mục lục + HTML từng chương) |
| `Ngữ pháp tiếng Anh toàn tập - IELTS 7.0.docx` | `public/data/books/en/` |
| Phụ lục A–D sách EN, Chương 21 sách JP + `content/phrases_extra.tsv`, `content/phrasal_doc_extra.tsv`, `content/phrases_ja.tsv` | `public/data/phrases.json` (khối cụm từ, cụm JA có cách đọc + romaji) |
| `content/readings.json` (bài đọc bổ sung) | `public/data/readings.json` |

Nội dung trong `content/` do AI soạn bổ sung (cụm từ ngoài sách, bài đọc) — sửa trực tiếp file đó rồi chạy `npm run data`.

Mã mục (`v-0001`, `k-9858`, `g-001`, `i-001`) lấy từ cột STT / chữ kanji, nên tiến độ người học vẫn giữ khi cập nhật dữ liệu,
miễn là không đánh lại STT.

## Bật Firebase (đăng nhập + đồng bộ tiến độ)

1. Tạo project trên https://console.firebase.google.com (ví dụ `learn-e-jp`).
2. **Authentication → Sign-in method → Google**: bật.
3. **Firestore Database**: tạo database (Production mode, region `asia-southeast1`).
4. **Project settings → Your apps → Web app**: chép cấu hình vào `.env` (copy từ `.env.example`).
5. Nếu project id khác `learn-e-jp`, sửa trong `.firebaserc`.
6. Sau khi deploy, thêm tên miền vào **Authentication → Settings → Authorized domains** nếu dùng tên miền riêng.

## Deploy

```bash
npm install -g firebase-tools   # nếu chưa có
firebase login
npm run deploy                  # build + deploy hosting, firestore rules, indexes
```

## Cấu trúc

```
doc/                 tài liệu gốc
scripts/             convert_xlsx.py, convert_docx.py
public/data/         dữ liệu tĩnh đã chuyển đổi (được commit để deploy không cần Python)
src/lib/             firebase, auth, tiến độ (progress), SRS, tải dữ liệu, phát âm
src/components/      Layout, các thành phần giao diện, thẻ từ/kanji/ngữ pháp
src/pages/           Trang chủ, Từ vựng, Kanji, Ngữ pháp, Sách, IELTS, Ôn tập, Quiz, Tiến độ
firestore.rules      mỗi người chỉ đọc/ghi dữ liệu của mình
```

Dữ liệu Firestore: `users/{uid}`, `users/{uid}/progress/{itemId}`, `users/{uid}/quizResults/{id}`.
Khi đăng nhập lần đầu, tiến độ học ở chế độ khách được gộp lên tài khoản.
