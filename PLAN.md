# Kế hoạch xây dựng website học tiếng Nhật – Anh (learn-e-jp)

## 1. Nguồn nội dung (thư mục `doc/`)

| File | Nội dung | Dùng làm |
|---|---|---|
| `Bộ dữ liệu học tiếng Nhật Anh Việt - N5 đến N2.xlsx` | 3.987 từ vựng JP (N5 739 · N4 679 · N3 2.099 · N2 470), 1.435 kanji, 206 mẫu ngữ pháp JP, 350 từ IELTS | **Nguồn dữ liệu chính** |
| `Giáo trình từ vựng Nhật Anh Việt - N5 đến N3.xlsx` | 3.517 từ N5–N3 | Trùng với file trên (file trên đã bao gồm) → chỉ dùng để đối chiếu |
| `Ngữ pháp tiếng Nhật toàn tập - N5 đến N3.docx` | 23 chương + phần 0 + 4 phụ lục, có bài tập & đáp án, đối chiếu với tiếng Anh | Bài đọc ngữ pháp JP |
| `Ngữ pháp tiếng Anh toàn tập - IELTS 7.0.docx` | 27 chương + 6 phụ lục (bất quy tắc, phrasal verbs, đề 50 câu, lộ trình 8 tuần) | Bài đọc ngữ pháp EN |

Các cột chính trong sheet **Từ vựng JP**: Cấp, Chủ đề, Từ (Kanji), Cách đọc, Loại từ, Âm Hán Việt, Nghĩa VN, Tiếng Anh, IPA, Collocation, Ví dụ JP/VN/EN.
Sheet **Kanji**: On/Kun, Hán Việt, nghĩa VN/EN, từ ví dụ. Sheet **Ngữ pháp JP**: Cấp, Chương, Mẫu, Cấu trúc, Ví dụ, Liên hệ tiếng Anh. Sheet **IELTS Anh-Nhật**: Chủ đề, từ, IPA, nghĩa VN/JP, collocation, ví dụ 3 thứ tiếng.

> Lưu ý: file Hướng dẫn ghi rõ dữ liệu do AI soạn, chưa đối chiếu danh sách JLPT chính thức → web cần có nút "Báo lỗi" ở mỗi từ.

## 2. Kiến trúc (giữ đơn giản)

- **Frontend**: Vite + React + TypeScript, React Router, CSS thuần (hoặc Tailwind).
- **Nội dung học = file tĩnh**: Excel/Word được chuyển sang JSON/HTML lúc build, đặt trong `public/data/`, phục vụ qua Firebase Hosting (CDN, miễn phí, không tốn lượt đọc Firestore).
- **Firebase**:
  - **Hosting**: chứa web + dữ liệu tĩnh.
  - **Authentication**: đăng nhập Google (khách vẫn học được, tiến độ lưu localStorage).
  - **Firestore**: chỉ lưu dữ liệu người dùng (tiến độ, lịch ôn, kết quả quiz).
- **Phát âm**: Web Speech API của trình duyệt (`ja-JP`, `en-GB`), không cần file audio.

```
doc/*.xlsx, *.docx ──(scripts/convert)──▶ public/data/*.json, *.html ──▶ Firebase Hosting
                                                                         │
Trình duyệt ◀────────────────────────────────────────────────────────────┘
    └── tiến độ học ──▶ Firestore  users/{uid}/progress/{itemId}
```

## 3. Cấu trúc thư mục dự kiến

```
learn-E-JP/
├─ doc/                      # tài liệu gốc (không sửa)
├─ scripts/
│  ├─ convert_xlsx.py        # Excel → JSON
│  └─ convert_docx.py        # Word → HTML theo chương (mammoth)
├─ public/data/
│  ├─ vocab/n5.json … n2.json
│  ├─ kanji.json
│  ├─ grammar-jp.json        # 206 mẫu (từ sheet)
│  ├─ ielts.json
│  └─ books/{jp,en}/index.json + ch-XX.html
├─ src/
│  ├─ lib/firebase.ts        # khởi tạo Firebase từ biến môi trường
│  ├─ lib/srs.ts             # thuật toán ôn lặp (SM-2 rút gọn)
│  ├─ pages/                 # Home, Vocab, Kanji, Grammar, Book, Review, Quiz, Stats
│  └─ components/            # Flashcard, WordCard, FilterBar, ProgressBar…
├─ firebase.json, .firebaserc, firestore.rules, firestore.indexes.json
└─ .env.example
```

## 4. Mô hình dữ liệu

**JSON tĩnh** (id ổn định để gắn tiến độ):
- Từ vựng: `{ id: "v-0001", level, topic, word, reading, pos, hanViet, vi, en, ipa, collocation, ex: { jp, vi, en } }`
- Kanji: `{ id: "k-願", level, kanji, on, kun, hanViet, vi, en, examples }`
- Ngữ pháp JP: `{ id: "g-001", level, chapter, pattern, structure, ex: { jp, vi, en }, enLink }`
- IELTS: `{ id: "i-001", topic, word, pos, ipa, vi, jp, jpReading, collocation, ex: { en, vi, jp } }`

**Firestore** (chỉ người dùng):
- `users/{uid}`: `displayName, targetLevel, dailyGoal, createdAt`
- `users/{uid}/progress/{itemId}`: `type, status (new|learning|mastered), ease, interval, dueAt, reviewCount, lastReviewedAt`
- `users/{uid}/quizResults/{autoId}`: `kind, level, score, total, createdAt`

## 5. Chức năng MVP

1. **Trang chủ**: chọn lộ trình *Tiếng Nhật (N5→N2)* hoặc *Tiếng Anh (IELTS)*; hiển thị số thẻ cần ôn hôm nay.
2. **Từ vựng JP**: lọc theo cấp → chủ đề, danh sách + thẻ chi tiết (kanji, cách đọc, Hán Việt, nghĩa Việt/Anh, ví dụ 3 thứ tiếng, nút phát âm).
3. **Kanji**: lưới chữ theo cấp, chi tiết On/Kun, Hán Việt, từ ví dụ.
4. **Ngữ pháp**: bảng 206 mẫu JP theo cấp/chương; đọc sách ngữ pháp JP & EN theo chương (mục lục bên trái).
5. **IELTS**: 350 từ theo chủ đề, kèm nghĩa tiếng Nhật.
6. **Flashcard + ôn lặp (SRS)**: lật thẻ → chấm *Quên / Khó / Nhớ / Dễ* → tính `dueAt` tiếp theo.
7. **Quiz trắc nghiệm**: kanji → nghĩa, nghĩa → từ, điền mẫu ngữ pháp.
8. **Thống kê**: % đã thuộc theo cấp (giống sheet Thống kê trong Excel).
9. **Tài khoản**: đăng nhập Google, đồng bộ tiến độ; khi đăng nhập lần đầu gộp tiến độ từ localStorage lên Firestore.

## 6. Lộ trình triển khai

| Giai đoạn | Việc | Kết quả |
|---|---|---|
| **0. Chuẩn bị** ✅ | Đọc tài liệu, viết plan, tạo sẵn cấu hình Firebase | File này + `firebase.json`, rules, `.env.example` |
| **1. Dữ liệu** ✅ | Viết `convert_xlsx.py`, `convert_docx.py`; sinh JSON/HTML; kiểm tra số lượng khớp (3.987 / 1.435 / 206 / 350) | `public/data/` |
| **2. Khung web** ✅ | Tạo Vite React TS, router, layout, `src/lib/firebase.ts` | Web chạy được ở local |
| **3. Trang xem nội dung** ✅ | Từ vựng, Kanji, Ngữ pháp, Sách, IELTS + tìm kiếm, phát âm | Học được không cần đăng nhập |
| **4. Học & ôn** ✅ | Flashcard, SRS, quiz, lưu tiến độ localStorage | Học có lịch ôn |
| **5. Tài khoản** ✅ | Firebase Auth (Google) + Firestore đồng bộ tiến độ, trang thống kê | Project `tiengviet-68b03` |
| **6. Triển khai** ✅ | `npm run deploy` (build + `firebase deploy`) | https://tiengviet-68b03.web.app |

> 11/12/2026: project `tiengviet-68b03` trước đó chạy app Mingo HR — đã thay Hosting, xóa dữ liệu Realtime Database và 31 tài khoản cũ;
> Realtime Database bị khóa bằng `database.rules.json` (web này chỉ dùng Firestore).

## 7. Các bước đưa lên Firebase (khi sẵn sàng)

1. Vào https://console.firebase.google.com → **Add project** (ví dụ `learn-e-jp`).
2. Bật **Authentication → Sign-in method → Google**.
3. Tạo **Firestore Database** (Production mode, region `asia-southeast1`).
4. **Project settings → Your apps → Web app** → chép cấu hình vào file `.env` (copy từ `.env.example`).
5. Sửa project id trong `.firebaserc` nếu khác `learn-e-jp`.
6. Chạy:
   ```bash
   firebase login
   npm run build
   firebase deploy            # hosting + firestore rules + indexes
   ```
   Thử ở local trước bằng `firebase emulators:start`.
