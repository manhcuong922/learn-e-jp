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

## 6b. Giai đoạn 7 — Cặp ngôn ngữ, romaji, từ vựng tiếng Anh, kế hoạch học

### 7.1 Ba cặp ngôn ngữ (chọn ở trang chủ / thanh trên cùng, lưu trên trình duyệt)

| Cặp | Dành cho | Nội dung hiện | Nghĩa hiển thị |
|---|---|---|---|
| **Nhật – Việt** (`jp-vi`) | Người Việt học tiếng Nhật | Từ vựng JP, Kanji, Ngữ pháp JP, Sách JP | Nghĩa Việt + Hán Việt + romaji |
| **Anh – Việt** (`en-vi`) | Người Việt học tiếng Anh | Từ vựng tiếng Anh, IELTS, Sách EN | Nghĩa Việt + IPA |
| **Anh – Nhật** (`en-jp`) | Học song song Anh ↔ Nhật | Tất cả nội dung | Từ JP → nghĩa Anh; từ EN → nghĩa Nhật (kèm romaji) |

Giao diện vẫn bằng tiếng Việt ở cả 3 chế độ. Tiến độ một mục dùng chung giữa các cặp.

### 7.2 Romaji
- Sinh lúc chuyển dữ liệu (`scripts/romaji.py`, Hepburn): `romaji` cho từ vựng, `onRomaji/kunRomaji` cho kanji, romaji cho từ ví dụ kanji và cho phần tiếng Nhật của từ tiếng Anh.
- Quy ước: âm dài viết đôi (コーヒー → `koohii`), `ん` trước nguyên âm/y → `n'`, `っ` gấp đôi phụ âm (`まっちゃ` → `matcha`), ngoại lệ chào hỏi `こんにちは` → `konnichiwa`.
- Tìm kiếm từ vựng/kanji nhận romaji. Có công tắc bật/tắt hiện romaji.

### 7.3 Từ vựng tiếng Anh (~3.500 từ)
- `public/data/english.json`: suy ra từ cột tiếng Anh của kho 3.987 từ JP (đã có IPA, ví dụ EN/VN/JP). Từ chính = nghĩa tiếng Anh **khớp với IPA nhất** (vì IPA đôi khi là của nghĩa thứ 2), bỏ trùng, bỏ từ đã có trong IELTS.
- Cấp (ước lượng theo cấp JLPT của từ gốc, không phải CEFR chính thức): N5 → **Cơ bản**, N4 → **Sơ cấp**, N3 → **Trung cấp**, N2 → **Nâng cao**; cộng nhóm **IELTS** (350 từ cũ). Mã `e-0001…` (loại `english`), IELTS giữ `i-001…`.

### 7.4 Kế hoạch học & theo dõi tiến độ (`/plan`)
- **Mục tiêu** theo cặp: JLPT N5/N4/N3/N2 (từ vựng + kanji + ngữ pháp cấp đó, xen kẽ theo tỉ lệ), Tiếng Anh Cơ bản/Sơ cấp/Trung cấp/Nâng cao, IELTS.
- **Kế hoạch** = mục tiêu + số thẻ mới/ngày (5–50) + hạn hoàn thành (tuỳ chọn). Hiện: % hoàn thành, ngày dự kiến xong, số thẻ/ngày cần để kịp hạn.
- **Học hôm nay** (`/study?mode=today`): toàn bộ thẻ đến hạn của cặp + thẻ mới còn lại trong hạn mức ngày.
- **Theo dõi**: chuỗi ngày học liên tiếp, lịch hoạt động 12 tuần, số thẻ ôn/học mới hôm nay, dự báo số thẻ cần ôn 7 ngày tới.
- Lưu: `users/{uid}` thêm `plans` (theo cặp) và `activity` (`{ "YYYY-MM-DD": { reviews, learned, quizzes } }`); khách lưu localStorage. Gộp khi đăng nhập: lấy giá trị lớn hơn mỗi ngày.
- Firestore rules: loại tiến độ thêm `english`.

### 7.6 Luyện nghe & phát âm (`/practice`, 12/12/2026)
- **Ngôn ngữ luyện** theo cặp: Nhật – Việt → tiếng Nhật; Anh – Việt → tiếng Anh; Anh – Nhật → chọn một trong hai.
- **Nguồn**: tiếng Nhật = từ vựng JP (từ + câu ví dụ) và câu ví dụ ngữ pháp; tiếng Anh = từ vựng tiếng Anh + IELTS (từ + câu ví dụ). Lọc theo cấp.
- **Luyện nghe** (giọng đọc của trình duyệt, có nút nghe chậm 0.6×), 10 câu/lượt:
  1. *Nghe – chọn nghĩa*: nghe từ/câu → chọn nghĩa (Việt, hoặc Anh/Nhật ở chế độ Anh – Nhật).
  2. *Nghe – chọn từ*: nghe → chọn cách viết đúng trong 4 từ.
  3. *Chép chính tả*: nghe từ → gõ lại. Tiếng Nhật chấp nhận chữ Nhật, kana (hiragana/katakana) hoặc romaji; tiếng Anh không phân biệt hoa/thường, dấu câu.
- **Luyện phát âm** (nhận giọng nói của trình duyệt — Chrome/Edge; cần cho phép micro): hiện từ/câu + nghe mẫu → bấm mic nói → hiện câu máy nghe được và điểm 0–100
  (so khớp với chữ viết và cách đọc, lấy điểm cao nhất trong các phương án máy nghe). ≥ 80 đạt, 60–79 gần đúng, < 60 thử lại. Mỗi từ được nói tối đa 3 lần.
- Kết quả mỗi lượt lưu vào lịch sử (trang Tiến độ) và tính vào lịch hoạt động; không thay đổi lịch ôn SRS.
- Trình duyệt không có giọng đọc / không hỗ trợ nhận giọng nói → hiện hướng dẫn thay vì lỗi.
- Sửa lỗi màn hình đen: URL dữ liệu gắn mã build (`?v=`) để không dùng `/data` cũ trong bộ nhớ đệm; thêm ErrorBoundary.

### 7.7 Nhóm từ, khối cụm từ, chuyên ngành & đọc hiểu (12/12/2026)

**Khối cụm từ** — loại mục mới `phrase` (`public/data/phrases.json`, mã `p-…`), có nghĩa Việt / Nhật / Anh và ví dụ:

| Nhóm (`group`) | Ngôn ngữ | Nguồn |
|---|---|---|
| `phrasal` Cụm động từ | EN | Phụ lục C sách EN (31) + **bổ sung** cụm động từ thông dụng |
| `irregular` Động từ bất quy tắc | EN | Phụ lục A sách EN |
| `academic` Cấu trúc học thuật | EN | Phụ lục D sách EN |
| `pattern` Động từ + V-ing / to V | EN | Phụ lục B sách EN (nghĩa tra từ kho từ tiếng Anh; không có nghĩa thì bỏ) |
| `biz`, `tech`, `med`, `env`, `law`, `research` Cụm từ chuyên ngành | EN | **bổ sung** (kinh doanh – tài chính, CNTT, y tế, môi trường, luật – chính trị, học thuật – nghiên cứu) |
| `jp-particle` Cụm trợ từ phức | JA | Chương 21 sách JP |

Nội dung **bổ sung** do AI soạn, đánh dấu `source: "bổ sung"` và hiện nhãn trên giao diện. Nguồn soạn: `content/phrases_extra.tsv`.

**Nhóm từ** (`/groups`): gom mọi mục học thành bộ có tiến độ riêng, học flashcard theo bộ (`/study?collection=<id>`):
- Theo cấp (đã có), **Khối cụm từ** (các nhóm trên + JP: cụm từ cố định `pos = Cụm`, thành ngữ cơ thể & 気, kính ngữ),
- **Chuyên ngành** — gom theo chủ đề trong giáo trình + cụm từ chuyên ngành: Kinh tế – kinh doanh, Công nghệ, Y tế – sức khỏe, Môi trường – khoa học, Xã hội – chính trị – pháp luật, Giáo dục, Du lịch – giao thông, Văn hóa – truyền thông.
- Kế hoạch học thêm mục tiêu: *Cụm động từ*, *Cụm từ chuyên ngành*.

**Đọc hiểu** (`/reading`): bài đọc **bổ sung** theo cấp và chủ đề (`content/readings.json`) — EN: Cơ bản → IELTS (gồm bài chuyên ngành); JA: N5 → N2 (furigana dạng `{漢字|かんじ}`, bật/tắt được).
- Mỗi bài: văn bản, bản dịch (Việt; hoặc Nhật/Anh ở chế độ Anh – Nhật), 3–4 câu hỏi trắc nghiệm có giải thích, danh sách từ khóa.
- Bấm vào từ trong bài → xem nghĩa (tra kho từ + cụm từ) → “Thêm vào ôn tập”.
- **Độ phủ từ vựng** (ước tính): % số từ trong bài bạn đã biết (từ chức năng như the/of/は/を tính là biết; từ nội dung tính là biết khi đã học — Đang học/Đã thuộc). ≥ 70%: nắm được ý chính; ≥ 90%: đọc khá thoải mái. Danh sách “từ chưa biết” để học bù.
- Tiếng Anh: tách từ theo khoảng trắng, đưa về dạng gốc đơn giản (-s, -es, -ies, -ed, -ied, -ing, gấp đôi phụ âm), nhận cụm từ nhiều chữ (tối đa 4 chữ) trước. Tiếng Nhật: khớp dài nhất theo kho từ (cả gốc động từ/tính từ), chuỗi hiragana coi là từ chức năng.
- Kết quả câu hỏi lưu vào lịch sử (nhóm “Đọc hiểu”).
- 12/12/2026 — mở rộng lên **46 bài** (EN 24: Cơ bản 5 · Sơ cấp 5 · Trung cấp 5 · Nâng cao 4 · IELTS 5; JA 22: N5 5 · N4 6 · N3 6 · N2 5),
  nguồn `content/readings*.json`. Mỗi bài có **nhãn ngữ pháp** `"Chương N | …"` (link tới chương sách) hoặc `"N2 | ～…"` (link trang Ngữ pháp N2);
  bộ bài phủ Chương 1–26 sách EN và Chương 1–23 sách JP. Danh sách có lọc theo cấp và thống kê số từ trong kho mà bài đọc dùng tới / đã học.
  Kiểm tra: bài thiếu nhãn ngữ pháp hoặc nhãn sai dạng → `convert_extra.py` báo lỗi.
- 12/12/2026 — **bài đọc theo nhóm**: mỗi bài thuộc nhóm = bộ chuyên ngành ở trang Nhóm từ (`<lang>-<domain>`; không có `domain` → `<lang>-daily` “Đời sống hằng ngày”)
  + nhóm khối cụm từ ghi rõ trong `groups` (vd `en-phrasal`, `ja-keigo`, `ja-idiom`, `ja-particle`). Trang Đọc hiểu lọc theo cấp **và** nhóm (`?group=`);
  trang Nhóm từ hiện “📖 N bài đọc” mỗi bộ, trang chi tiết bộ liệt kê bài đọc. Mở rộng thêm ~30 bài để mỗi nhóm chuyên ngành có bài ở nhiều cấp, cả hai thứ tiếng.
  Kiểm tra: `domain` phải thuộc danh sách miền; `groups` phải cùng tiền tố ngôn ngữ của bài; test `readingGroups` (miền → nhóm, không miền → daily, cộng nhóm cụm từ, không trùng).

### 7.5 Kịch bản test
- `romaji.py`: おはようございます→ohayougozaimasu, こんにちは→konnichiwa, がっこう→gakkou, まっちゃ→matcha, しゃしん→shashin, じゅぎょう→jugyou, きんえん→kin'en, こんや→kon'ya, コーヒー→koohii, ファイル→fairu, ディズニー→dizunii, よん/し→yon/shi.
- `activity.ts`: chuỗi ngày = 3 khi học 9,10,11/12 và hôm nay 11/12; = 2 khi hôm nay 12/12 chưa học (tính tới hôm qua); = 0 khi bỏ 1 ngày; gộp lấy max từng trường.
- `plan.ts`: còn 100 thẻ, 20 thẻ/ngày, hôm nay 11/12 → xong 15/12; hạn 20/12 (10 ngày tính cả hôm nay) → cần 10 thẻ/ngày; hạn mức mới hôm nay = 20 − đã học 5 = 15; xen kẽ 2 bộ 4 và 2 thẻ theo tỉ lệ.
- `srs.ts`: thẻ mới chấm Quên → 10 phút; Nhớ → 2 ngày; Dễ → 4 ngày; khoảng ≥ 21 ngày → Đã thuộc.
- `practice.ts`: similarity("abc","abc")=1, ("kitten","sitting")≈0.57; chép chính tả 学校 đúng với "学校", "がっこう", "ガッコウ", "gakkou", "Gakkou"; sai với "gakko"; tiếng Anh "Good morning!" khớp "good morning";
  điểm phát âm: máy nghe "学校" cho 学校/がっこう → 100; "がっこ" → < 100 và ≥ 60; "Hello" cho "good morning" → < 60; lấy điểm cao nhất trong nhiều phương án;
  câu hỏi nghe: chọn nghĩa ở Nhật – Việt là nghĩa Việt, Anh – Nhật là tiếng Anh; nghe tiếng Anh ở Anh – Nhật thì nghĩa là tiếng Nhật; mỗi câu 4 đáp án khác nhau.
- `convert_extra.py` / `test_extra.py`: mã cụm từ ổn định theo nhóm + nội dung; Phụ lục B tách đúng "avoid + V-ing", "advise + O + to V", bỏ ghi chú ngoặc ("observe (+ V1 hoặc V-ing)" → "observe"); ví dụ cụm trợ từ bỏ cách đọc trong ngoặc; bài đọc thiếu bản dịch / đáp án ngoài phạm vi / không đủ 4 lựa chọn → báo lỗi.
- `reading.ts`: emissions→emission, stopped→stop, cheaper→cheap, workers→work; "set off", "dropped out of" nhận thành cụm; "went" → go; "The market is big." chưa học gì → 2/4 (the, is); tên riêng giữa câu & số không tính chưa biết; café không bị cắt;
  tiếng Nhật: 日本語 khớp dài nhất, 食べました → 食べ (gốc) + ました (chức năng), không cắt ngang chữ có furigana, 七時 / 三千円 / 約六割 tính là biết.
- `collections.ts`: "Công việc & kinh doanh", "Economy" → biz; "Academic verbs" → research; Nhật – Việt chỉ thấy bộ tiếng Nhật; bộ chuyên ngành kinh doanh = từ theo chủ đề + cụm biz.
- `quiz.ts`: mẫu động từ hỏi động từ, đáp án là cấu trúc; cụm trợ từ JP câu hỏi chữ Nhật, đáp án Việt / Anh theo cặp.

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

## 6c. Giai đoạn 8 — Thêm khối từ & nhiều cách học (12/12/2026)

### 8.1 Khối từ mới (`content/phrases_extra.tsv`, `content/phrases_ja.tsv` — **bổ sung**)
| Nhóm | Ngôn ngữ | Nội dung |
|---|---|---|
| `collocation` | EN | Kết hợp từ thông dụng: make a decision, take a break… |
| `idiom` | EN | Thành ngữ: piece of cake, break the ice… |
| `linking` | EN | Từ nối / liên kết lập luận: in addition, on the contrary… |
| `jp-conversation` | JA | Mẫu câu giao tiếp: よろしくお願いします… |
| `jp-onomatopoeia` | JA | Từ tượng thanh – tượng hình: ドキドキ, ぺこぺこ… |
| `jp-yoji` | JA | Thành ngữ bốn chữ 四字熟語: 一石二鳥… |
| `jp-conjunction` | JA | Liên từ 接続詞: しかし, つまり… |
- Cụm tiếng Nhật có thêm `reading` (kana) và `romaji` (sinh bằng `romaji.py`). Mỗi nhóm thành một bộ ở trang Nhóm từ; kế hoạch thêm mục tiêu *Collocation & thành ngữ*, *Mẫu câu giao tiếp tiếng Nhật*.
- Luyện nghe/quiz/flashcard dùng được các nhóm mới; bài đọc nhận diện cụm (tô & tra nghĩa).

### 8.2 Trang **Luyện tập** (`/games`) — 5 cách học mới, nguồn = một bộ ở Nhóm từ hoặc “Từ đang học”
1. **Ghép cặp**: 6 từ ↔ 6 nghĩa, tính giờ, số lần sai.
2. **Đúng / Sai nhanh**: 60 giây, từ + nghĩa có khớp không (≈ một nửa đúng; nghĩa sai lấy của từ khác).
3. **Gõ từ**: xem nghĩa → gõ từ (EN không phân biệt hoa/thường; JA nhận chữ Nhật, kana, romaji); gợi ý chữ cái đầu.
4. **Điền vào câu**: câu ví dụ che từ cần học (nhận cả dạng chia: deleted, studies; tiếng Nhật khớp chữ hoặc gốc) → chọn 1 trong 4.
5. **Sắp xếp câu**: câu ví dụ bị xáo trộn thành mảnh (EN theo từ, 4–12 từ; JA theo cụm “chữ Hán/katakana + hiragana”, 3–8 mảnh) → xếp lại.
- Gõ từ và Điền vào câu: trả lời sai → thẻ vào lịch ôn (như Quiz). Mọi trò lưu kết quả vào lịch sử và lịch hoạt động.

### 8.3 Kịch bản test
- `games.ts`: ghép cặp 6 cặp không trùng từ/nghĩa; đúng/sai: thẻ “sai” luôn có nghĩa khác nghĩa thật; điền câu: "I deleted the data." + delete → che "deleted"; "She studies hard." + study → "studies"; 学校へ行きます + 学校 → che 学校; 食べました + 食べる → che 食べ; không tìm thấy → null;
  sắp xếp: "I like green tea." → 4 mảnh, ghép đúng thứ tự → true; 私は学生です。 → [私は, 学生です。]; câu quá ngắn/dài → null.
- `convert_extra.py`: cụm JA có `reading` và `romaji`; nhóm mới có mặt; mã ổn định.
