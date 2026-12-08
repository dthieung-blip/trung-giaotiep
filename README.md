# 语影学堂 · Yǔyǐng Academy — Hán Ngữ Điện Ảnh (`trung-giaotiep`)

Nền tảng học **tiếng Trung Phổ Thông (普通话) giao tiếp chuẩn học thuật & điện ảnh** dành riêng cho người Việt — kết hợp Ngôn ngữ học đối chiếu Việt–Trung, biểu đồ cao độ thanh điệu Chao (1–5), âm thanh bản địa tĩnh (không cần backend), đối thoại phim & nhạc Hoa, ghi âm micro chấm điểm `%` thực tế (YIN F₀ DSP + ASR) và thẻ nhớ lặp lại ngắt quãng SM-2 SRS.

- **Link bản chạy trực tuyến (GitHub Pages):** `https://<username>.github.io/trung-giaotiep/`

---

## Tính năng nổi bật

1. **Tổng quan & Nền tảng Học thuật:** Trải nghiệm *Thanh Điệu Sống* tương tác ngay đầu trang, 4 trụ cột phương pháp (Krashen i+1, Swain Output, TBLT, SRS) và bảng đối chiếu 12 bẫy phát âm/cú pháp Việt–Trung.
2. **Câu Giao Tiếp Cơ Bản (42 câu · 6 tình huống):** Chào hỏi, Lịch sự, Ăn uống, Đi lại, Mua sắm, Phản xạ hằng ngày — có nút nghe `1.0x / 0.75x`, chế độ *Luyện phản xạ nhanh (Flash Drill)* và ghi âm chấm điểm `%`.
3. **Phòng Thí Nghiệm Ngữ Âm & Thanh Điệu:** Biểu đồ cao độ Chao (1–5) tương tác với âm thanh F₀ tổng hợp + giọng đọc bản địa, Máy biến điệu (`T3+T3`, nửa thanh 3, `一`, `不`), 18 âm vị đối chiếu Việt–Trung (IPA + cặp tối thiểu) và bài kiểm tra nhận diện thanh điệu.
4. **Rạp Phim, Nhạc Hoa & Đối Thoại Đời Thực:**
   - **Thoại Phim Kinh Điển** (*花样年华*, *去有风的地方*, *大话西游*) & **Lời Bài Hát Nổi Tiếng** (*月亮代表我的心*, *童话*, *甜蜜蜜*) kèm thử thách **Điền Từ (Cloze)** và mẫu ứng dụng giao tiếp đời thực.
   - **5 màn Hội Thoại Đời Thực** phân nhánh ngữ vực (Bắc Kinh, Thành Đô, Cao tốc, Chợ đêm, Thượng Hải) với phân tích từng từ (Gloss).
5. **Lộ Trình HSK 3.0 & CEFR (A1–B2):** 4 chặng giao tiếp, chuẩn đầu ra Can-Do và 8 công thức cú pháp cốt lõi.
6. **Xưởng Cú Pháp, Chiết Tự & Thẻ Nhớ SRS:** Ghép câu phá bẫy trật tự từ Việt–Trung, thẻ nhớ 3D lật mặt phân tích bộ thủ *Chiết tự*, bảng luyện viết mực Tàu **Điền Tự Cách (田字格)** và ghi âm chấm `%`.
7. **Ghi âm Micro & Chấm Điểm Thực Tế (0–100%):** Phân tích đường cao độ F₀ trực tiếp trên trình duyệt bằng thuật toán YIN kết hợp nhận diện giọng nói `zh-CN`, vẽ chồng đường thanh điệu của bạn lên đường chuẩn Chao (1–5) và cho phép nghe lại giọng mình.

---

## Chạy cục bộ (Local Development)

Yêu cầu: **Node.js 20+** (khuyến nghị Node 22).

```bash
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:5173`.

### Kiểm thử bản build sản xuất (Production Preview)

```bash
npm run build
npm run preview
```

Kiểm thử đúng đường dẫn subpath GitHub Pages (`/trung-giaotiep/`):

```bash
VITE_BASE_PATH=/trung-giaotiep/ npm run build
VITE_BASE_PATH=/trung-giaotiep/ npm run preview
```

---

## Cập nhật nội dung & tái tạo âm thanh tĩnh (macOS)

Toàn bộ phát âm mẫu tiếng Phổ Thông được tạo sẵn dưới dạng file AAC (`.m4a`) gọn nhẹ trong `public/audio/` và ánh xạ qua `src/data/staticAudioManifest.ts`, giúp trang chạy mượt trên GitHub Pages ở mọi thiết bị mà không cần máy chủ backend.

Khi bạn thêm hoặc sửa câu tiếng Trung trong `src/data/*.ts`, chỉ cần chạy lại trên macOS:

```bash
npm run generate:audio
```

Script sẽ tự động tạo file `.m4a` mới (bỏ qua file đã có, dọn file thừa) và cập nhật `src/data/staticAudioManifest.ts`.

---

## Đẩy lên GitHub & tự động deploy GitHub Pages

Workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) đã được cấu hình sẵn để tự động build và deploy lên GitHub Pages mỗi khi bạn push vào nhánh `main`.

1. Tạo repository trống tên **`trung-giaotiep`** trên GitHub (không cần khởi tạo README/gitignore).
2. Gắn remote và đẩy code lên nhánh `main`:
   ```bash
   git remote add origin https://github.com/<username>/trung-giaotiep.git
   git push -u origin main
   ```
3. Trên GitHub, vào **Settings → Pages → Build and deployment → Source**, chọn **GitHub Actions**.
4. Chờ workflow hoàn tất (~1 phút) và truy cập `https://<username>.github.io/trung-giaotiep/`.
