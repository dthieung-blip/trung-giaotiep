# Nghiên Cứu Sư Phạm & Thiết Kế Học Thuật: 语影学堂 (Yǔyǐng Academy — Hán Ngữ Điện Ảnh)

> **Hệ thống học giao tiếp tiếng Trung Quốc Phổ thông (普通话 — Pǔtōnghuà) chuẩn học thuật dành cho người Việt**
> Biên soạn bởi Hội đồng Nghiên cứu Ngôn ngữ học Ứng dụng (SLA) & Hán ngữ học Đối chiếu.

---

## 1. Khung Lý Thuyết Thụ Đắc Ngôn Ngữ Thứ Hai (SLA) & Phương Pháp 4 Trụ Cột

### 1.1. Tại sao người trưởng thành Việt Nam học tiếng Trung lâu vẫn khó giao tiếp tự nhiên?

Dù tiếng Việt và tiếng Hán có lịch sử tiếp xúc ngôn ngữ sâu rộng (khoảng 60–70% từ vựng Hán-Việt) và cùng thuộc loại hình ngôn ngữ thanh điệu, đơn lập (isolating tonal languages), phần lớn người học trưởng thành tại Việt Nam vẫn rơi vào 4 "điểm nghẽn hóa thạch" (fossilization bottlenecks):

1. **Ánh xạ âm vị sai từ tiếng mẹ đẻ (Negative L1 Phonological Transfer):** Người học dùng hệ thống phụ âm và thanh điệu tiếng Việt để "đọc lái" Pinyin (ví dụ: đọc `b/d/g` thành âm hữu thanh tiếng Việt, đánh đồng Thanh 3 với thanh hỏi, đọc Thanh 4 thành thanh huyền hoặc thanh nặng). Hệ quả là người bản ngữ không hiểu hoặc liên tục hiểu nhầm từ vựng (đặc biệt do lỗi biến điệu thanh 3 và cặp bật hơi/không bật hơi).
2. **Hội chứng "Sổ tay mẫu câu chết" (Phrasebook Illusion):** Học thuộc lòng các câu rời rạc không gắn ngữ cảnh ngữ dụng (pragmatics) và thanh điệu liên kết (connected speech / prosody). Khi ra đời thực (quán trà, ga tàu cao tốc, chợ đêm, văn phòng), chỉ cần đối phương nói chệch kịch bản hoặc dùng từ đệm ngữ khí (`吧`, `呢`, `嘛`, `呀`), người học lập tức đứng hình.
3. **Dịch từng từ theo trật tự tiếng Việt (Syntactic Calquing):** Tiếng Việt đặt định ngữ và trạng ngữ nơi chốn/thời gian **sau** trung tâm (`uống trà ở Bắc Kinh hôm qua`), trong khi tiếng Hán đặt **trước** trung tâm (`昨天在北京喝茶`). Lỗi cấu trúc này khiến câu nói tuy đúng từ vựng nhưng nghe rất "ngô nghê" và khó tiếp nhận.
4. **Học mặt chữ kiểu "mẹ mẹo dân gian" tách rời cấu trúc ngữ âm–ngữ nghĩa:** Nhồi nhét chữ Hán bằng cách chép phạt cơ học hoặc dùng câu chuyện chiết tự bịa đặt (folk etymology), bỏ qua bản chất **hình thanh (形声 — phono-semantic compounds)** chiếm tới hơn 80% chữ Hán hiện đại.

### 1.2. Kiến trúc Sư phạm 4 Trụ Cột của 语影学堂 (Yǔyǐng Academy)

Chương trình tích hợp 4 nền tảng khoa học ngôn ngữ hiện đại thành một vòng lặp thụ đắc khép kín:

| Trụ cột | Cơ sở Lý thuyết SLA | Cơ chế triển khai trong ứng dụng |
| :--- | :--- | :--- |
| **1. Âm vị học Cấu âm – Thính giác** *(Acoustic-Articulatory Phonology)* | Mô hình Thụ đắc Âm lời nói **SLM-r** (Flege & Bohn, 2021) & Hệ thống Ngũ độ Tiêu âm của **Triệu Nguyên Nhiệm** (Yuen Ren Chao, 1930) | Trực quan hóa đường nét tần số cơ bản $F_0$ (Chao pitch contours), tổng hợp âm thanh đường cong thanh điệu bằng Web Audio API, phân biệt nguyên thanh vs. biến điệu thực tế, kèm hướng dẫn vị trí cấu âm đối chiếu Việt–Hán và cặp tối thiểu (minimal pairs). |
| **2. Đầu vào Điện ảnh Khả hiểu** *(Comprehensible Cinematic Input)* | Giả thuyết Đầu vào **$i + 1$** (Krashen, 1985) & Học tập Tình huống (*Situated Cognition*) | 5 bối cảnh giao tiếp điện ảnh đời thực (Bắc Kinh, Thành Đô, Ga Cao Tốc, Chợ Đêm, Thượng Hải) với nhịp thoại tự nhiên, giải nghĩa từng hình vị (morpheme gloss), ghi chú văn hóa – ngữ dụng và biến điệu khi nói nhanh. |
| **3. Đầu ra Tương tác & Ngữ dụng** *(Interactive Pragmatic Output)* | Giả thuyết Đầu ra **Output Hypothesis** (Swain, 1995) & Phương pháp Giao tiếp theo Nhiệm vụ **TBLT** (Ellis, 2003) | Các điểm phân nhánh hội thoại (branching decision points) buộc người học chọn phát ngôn phù hợp sắc thái (tự nhiên – lịch sự vs. cứng nhắc/dịch word-by-word từ tiếng Việt), kèm phản hồi ngôn ngữ học tức thì và luyện nói nhận diện giọng nói `zh-CN`. |
| **4. Cú pháp Tri nhận & Lặp lại Ngắt quãng** *(Cognitive Syntax & SRS)* | Lý thuyết Cú pháp Đề-Thuyết (Li & Thompson, 1981) & Thuật toán **SM-2 Spaced Repetition** (Woźniak) | Bài tập lắp ghép trật tự câu đánh trực diện vào bẫy ngữ pháp Việt–Hán, kết hợp thẻ từ vựng phân tích bộ thủ – chiết tự chuẩn ngữ văn học (phân biệt bộ biểu nghĩa và phần biểu âm) lưu vết theo chu kỳ quên lãng. |

---

## 2. Ngôn Ngữ Học Đối Chiếu Việt – Hán Phổ Thông (Vietnamese–Mandarin Contrastive Linguistics)

Đây là phần cốt lõi giúp người Việt vượt qua giai đoạn "nói tiếng Trung bằng giọng tiếng Việt".

### 2.1. Hệ thống Thanh điệu (Tones) & Biến điệu (Tone Sandhi)

| Thanh điệu | Ký hiệu | Ngũ độ Chao | Mô tả âm học & Độ dài | Đối chiếu tiếng Việt & Lỗi người Việt hay mắc | Ví dụ chuẩn |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **Thanh 1** *(阴平 yīnpíng)* | `ā` | **`55`** | Cao, phẳng, căng và ổn định từ đầu tới cuối. | Thanh ngang tiếng Việt thường ở mức `[33]`–`[44]` và hay tụt nhẹ ở cuối âm tiết. Người Việt hay đọc Thanh 1 **quá thấp**, khiến người Trung Quốc tưởng là Thanh 3 hoặc Thanh 4 nhẹ. | `妈 mā [55]` (mẹ) |
| **Thanh 2** *(阳平 yángpíng)* | `á` | **`35`** | Khởi từ tầm trung `3`, trượt mượt lên đỉnh `5`, không tắc thanh hầu. | Gần thanh sắc nhưng mềm hơn, điểm bắt đầu thấp hơn và **không đột ngột**. Cần tránh đọc giống thanh hỏi (tụt xuống rồi mới lên). | `麻 má [35]` (cây gai / tê) |
| **Thanh 3** *(上声 shǎngshēng)* | `ǎ` | **`214`** *(độc lập)* / **`21`** *(thực tế)* | Khi đứng một mình hoặc cuối câu có đường cong hạ trầm sâu rồi uốn nhẹ lên (`214`). **Trong giao tiếp, ~80% trường hợp là Bán tam thanh `[21]`** (chỉ hạ trầm sâu, hơi khàn/creaky voice, KHÔNG uốn lên). | Rất gần phần trầm của thanh hỏi giọng Bắc. **Bẫy lớn nhất:** Người Việt cố uốn lên `214` cho mọi Thanh 3 giữa câu làm lời nói bị "vấp", chậm và thiếu tự nhiên. | `马 mǎ [214]` (ngựa); `老师 lǎoshī [21+55]` |
| **Thanh 4** *(去声 qùshēng)* | `à` | **`51`** | Rơi thẳng, nhanh và dứt khoát từ đỉnh `5` xuống đáy `1`. Thời lượng ngắn nhất trong 4 thanh chính. | **Hai bẫy kinh điển:** (1) Đọc thành thanh huyền `[21]` (khởi điểm quá thấp); (2) Đọc thành thanh nặng `[21ʔ]` (ngắt cổ họng đột ngột). Hãy khởi cao ngang Thanh 1 rồi thả rơi tự do không tắc họng. | `骂 mà [51]` (mắng) |
| **Thanh nhẹ** *(轻声 qīngshēng)* | `a` | *Phụ thuộc* | Ngắn (~50% thời lượng), nhẹ, mất thanh gốc. Cao độ sau T1→`[2]`, T2→`[3]`, **T3→`[4]` (nghe cao hơn phần `[21]` của T3!)**, T4→`[1]`. | Tiếng Việt không có hiện tượng trung hòa thanh điệu bắt buộc ở mức âm vị. Người Việt hay đọc rõ thanh gốc của `的, 吗, 吧, 们` làm câu nói nặng nề như robot. | `妈妈 māma`, `我的 wǒ de` |

#### 4 Quy tắc Biến điệu Bắt buộc trong Giao tiếp (Surface Realization Rules)

1. **Biến điệu Thanh 3 + Thanh 3 (`T3 + T3 → T2 + T3`):**
   - Quy tắc: Khi hai âm tiết mang Thanh 3 đứng liền nhau trong cùng một nhịp hơi, âm tiết thứ nhất biến thành Thanh 2 `[35]`.
   - Ví dụ: `你好` (nguyên thanh `nǐ hǎo` → đọc thực tế **`ní hǎo`**), `可以` (`kěyǐ` → **`kéyǐ`**), `水果` (`shuǐguǒ` → **`shuíguǒ`**).
   - Chuỗi 3 thanh 3 phụ thuộc vào cấu trúc cú pháp: `我很好` `[我 [很好]]` → `wǒ hén hǎo` hoặc `wó hén hǎo`; `展览馆` `[[展览] 馆]` → `zhánlán guǎn`.
2. **Bán tam thanh (`T3 + T1/T2/T4/T0 → [21] + T1/T2/T4/T0`):**
   - Trước mọi thanh khác Thanh 3, Thanh 3 chỉ giữ phần nửa đầu trầm sâu `[21]` mà không uốn lên `4`.
   - Ví dụ: `北京` (`Běijīng` → `[21]+[55]`), `喜欢` (`xǐhuan` → `[21]+[4]`), `米饭` (`mǐfàn` → `[21]+[51]`).
3. **Biến điệu của `一 (yī)`:**
   - Giữ nguyên Thanh 1 (`yī [55]`): khi đếm số, đứng cuối từ, chỉ số thứ tự (`第一 dì-yī`, `一、二、三`, `星期一 xīngqīyī`).
   - Trước **Thanh 4** → đọc thành **Thanh 2 (`yí [35]`)**: `一个 yí gè`, `一样 yíyàng`, `一共 yígòng`, `一定 yídìng`.
   - Trước **Thanh 1, 2, 3** → đọc thành **Thanh 4 (`yì [51]`)**: `一天 yì tiān`, `一杯 yì bēi`, `一年 yì nián`, `一点儿 yìdiǎnr`.
   - Xen giữa động từ lặp lại → **Thanh nhẹ (`yi`)**: `看一看 kàn yi kàn`, `试一试 shì yi shì`.
4. **Biến điệu của `不 (bù)`:**
   - Giữ nguyên Thanh 4 (`bù [51]`): đứng độc lập hoặc trước Thanh 1, 2, 3 (`不多 bù duō`, `不忙 bù máng`, `不好 bù hǎo`).
   - Trước **Thanh 4** → đọc thành **Thanh 2 (`bú [35]`)**: `不对 bú duì`, `不是 bú shì`, `不用 búyòng`, `不错 búcuò`.
   - Xen giữa cấu trúc chính phản / bổ ngữ khả năng → **Thanh nhẹ (`bu`)**: `去不去 qù bu qù`, `听不懂 tīng bu dǒng`.

---

### 2.2. Đối chiếu Phụ âm & Nguyên âm Trọng điểm (Các bẫy cấu âm Việt–Hán)

1. **Đối lập Bật hơi vs. Không bật hơi (`b/p`, `d/t`, `g/k`) thay vì Hữu thanh vs. Vô thanh:**
   - Tiếng Việt phân biệt `b /ɓ/` (hữu thanh hút vào) với `p /p/`. Tiếng Trung **không có âm tắc hữu thanh**: `b /p/`, `d /t/`, `g /k/` là âm **vô thanh không bật hơi** (giống chữ `p`, `t`, `c/k` tiếng Việt nhưng dây thanh không rung trước khi mở miệng), còn `p /pʰ/`, `t /tʰ/`, `k /kʰ/` là âm **vô thanh bật hơi mạnh** (đặt tờ giấy trước miệng, tờ giấy phải bay mạnh).
   - **Bẫy Việt:** Đọc `bàba` bằng `b` tiếng Việt; đọc `gēge` bằng âm xát `g /ɣ/` tiếng Việt thay vì âm tắc ngạc mềm `/k/`; đọc `p, k` quá yếu hơi khiến người nghe nhầm thành `b, g`.
2. **Ba dãy phụ âm xuýt (Three-Way Sibilant System):**
   - **Âm đầu lưỡi trước (Alveolar):** `z /ts/`, `c /tsʰ/`, `s /s/` — đầu lưỡi tì thẳng sau chân răng cửa, lưỡi phẳng. Khác hoàn toàn `d/gi` tiếng Việt; `c` bật hơi rất rõ.
   - **Âm quặt lưỡi (Retroflex / Post-alveolar):** `zh /ʈʂ/`, `ch /ʈʂʰ/`, `sh /ʂ/`, `r /ʐ/` — đầu lưỡi cong lên gần vòm cứng sau lợi, môi hơi khum tròn nhẹ. Đặc biệt `r /ʐ/` là âm xát quặt lưỡi hữu thanh êm (không rung lưỡi bần bật, không đọc thành `d/z` kiểu Bắc Bộ).
   - **Âm mặt lưỡi (Alveolo-palatal):** `j /tɕ/`, `q /tɕʰ/`, `x /ɕ/` — chỉ kết hợp với nguyên âm hàng trước `i /i/` và `ü /y/` (viết bỏ 2 chấm thành `u`). Đầu lưỡi hạ sát sau răng cửa dưới, mặt lưỡi trước nâng sát ngạc cứng, khóe miệng hơi dẹt (với `i`) hoặc chu tròn (với `ü`). **Bẫy Việt:** Đọc `q` thiếu bật hơi (nhầm với `j`), đọc `x` thành `x /s/` (nhầm `xiǎo 小` với `sǎo 扫`).
3. **Nguyên âm tròn môi hàng trước `ü /y/`:**
   - Tiếng Việt không có âm vị `/y/`. Người học hay biến nó thành nguyên âm đôi `uy /wi/` (ví dụ đọc `qù 去` thành "chuy", `lǜ 绿` thành "luy").
   - **Kỹ thuật chuẩn:** Phát âm `i /i/`, giữ nguyên vị trí lưỡi, từ từ chu tròn môi chặt như thổi sáo và **khóa cứng khẩu hình** suốt thời lượng âm tiết.
4. **Nguyên âm đầu lưỡi đỉnh âm tiết `-i` trong `zi/ci/si` (`/z̩/`) và `zhi/chi/sh/ri` (`/ʐ̩/`):**
   - Dù viết bằng chữ cái `i`, đây **không phải** nguyên âm `/i/`! Nó là sự kéo dài có thanh tính của chính vị trí cấu âm phụ âm đứng trước. **Bẫy Việt:** Đọc `shì 是` thành "sị/shị" hay `sì 四` thành "xị".
5. **Cặp vần mũi `-n /n/` vs. `-ng /ŋ/` và Hiện tượng Nhi hóa (儿化 — Erhua):**
   - Cần phân tách rạch ròi `an/ang`, `en/eng`, `in/ing` (đặc biệt với người nói giọng Nam Bộ vốn hay trung hòa `-n/-ng`).
   - Tại phương ngữ Bắc Kinh (tiêu chuẩn giao tiếp miền Bắc), hậu tố `儿 (-r)` không đọc thành một âm tiết riêng `ér` mà uốn lưỡi hòa vào vần trước (`一点儿 yìdiǎnr`, `胡同儿 hútòngr`, `哪儿 nǎr`).

---

### 2.3. Đối chiếu Cú pháp Cốt lõi (Vietnamese Head-Initial vs. Mandarin Modifier-Before-Head)

| Cấu trúc | Tiếng Việt (Trung tâm đứng trước) | Tiếng Trung chuẩn (Định/Trạng ngữ đứng trước) | Lỗi "Calque" cần triệt tiêu |
| :--- | :--- | :--- | :--- |
| **Cụm Danh từ (NP)** | Trà **[ngon nhất ở Thành Đô]** | **[成都最好喝] 的** 茶 | `*茶最好喝在成都` |
| **Thời gian + Địa điểm + Hành động** | Tôi **uống trà** *(ở Bắc Kinh)* *(hôm qua)* | 我 **昨天** **在北京** **喝了茶** | `*我喝茶在北京昨天` |
| **Cấu trúc So sánh (`比`)** | Món này **cay hơn** món kia | 这个菜 **比** 那个菜 **辣** | `*这个菜辣比那个菜` |
| **Đề – Thuyết (Topic-Comment)** | Căn phòng này, tôi đã xem rồi | 这个房间，我已经看过了。 | Lạm dụng cấu trúc bị động dịch từ tiếng Việt hoặc lặp tân ngữ thừa |
| **Tiểu từ thể `了` vs. `过`** | Đã ăn / Từng ăn | `吃了` (hoàn thành sự việc) vs. `吃过` (kinh nghiệm đã trải qua) | Nhầm `了` là dấu hiệu thì quá khứ tuyệt đối (dùng sai `*我昨天去了北京了` khi kể thói quen quá khứ) |
| **Câu chữ `把` (Disposal)** | Hãy gửi tài liệu này cho tôi | 请 **把这份文件** 发给我 | Tránh câu chữ `把` khiến diễn đạt thiếu tự nhiên khi động từ có bổ ngữ kết quả/phương hướng |
| **Tiểu từ ngữ khí (`吧/呢/嘛`)** | nhé / nhỉ / đấy / mà | `走吧` (gợi ý nhẹ), `你呢？` (hỏi ngược/tiếp diễn), `没关系嘛` (dịu giọng/hiển nhiên) | Bỏ quên ngữ khí từ làm câu nói khô cứng, thiếu thiện cảm xã giao |

---

## 3. Lộ Trình Giao Tiếp 4 Giai Đoạn Chuẩn HSK 3.0 (Bậc 1–4) & CEFR (A1–B2)

Khác với giáo trình thi cử truyền thống chỉ đếm từ vựng, lộ trình 4 giai đoạn của **语影学堂** neo theo khung năng lực hành động (*Can-Do Descriptors*) của **CEFR (A1–B2)** kết hợp tiêu chuẩn **Tân HSK 3.0 (2021)**.

### Giai đoạn 1: Khai Thanh Lập Âm (声韵启蒙) — CEFR A1 | HSK 3.0 Bậc 1
- **Thời lượng mục tiêu:** 45–60 giờ (4–6 tuần) | **Từ vựng hoạt động:** ~300–500 từ (tập trung nghe–nói phản xạ)
- **Mục tiêu cốt lõi:** Xóa sạch lỗi phát âm "tiếng Trung giọng Việt", làm chủ 4 thanh + thanh nhẹ, 4 quy tắc biến điệu cốt lõi, đối lập bật hơi và 3 dãy phụ âm xuýt.
- **3 Học phần:**
  1. *Bản đồ Ngũ độ Thanh điệu & Bán tam thanh* (Tones 1–5 + Half-Third realization).
  2. *Giải phẫu Phụ âm & Nguyên âm Bẫy người Việt* (`b/p, d/t, g/k`, `zh/ch/sh/r` vs `z/c/s` vs `j/q/x`, `ü /y/`).
  3. *Chào hỏi Ngõ Cổ & Giới thiệu Bản thân* (Câu chữ `是`, `叫`, đại từ nghi vấn `什么/哪儿`, ngữ khí `呢/吗`).
- **Chuẩn đầu ra Can-Do:** Nhận diện đúng >90% tổ hợp 2 thanh điệu; tự giới thiệu tên, quốc tịch, nghề nghiệp; chào hỏi đúng sắc thái lịch sự (`您` vs `你`) tại không gian đời thường.

### Giai đoạn 2: Nhịp Điệu Đời Sống (市井烟火) — CEFR A2 | HSK 3.0 Bậc 2
- **Thời lượng mục tiêu:** 80–100 giờ (6–8 tuần) | **Từ vựng hoạt động:** ~800–1.200 từ
- **Mục tiêu cốt lõi:** Giao tiếp trôi chảy trong các giao dịch thực tế (ăn uống, gọi món, số đếm/tiền tệ, hỏi đường, di chuyển tàu cao tốc, đặt lịch).
- **3 Học phần:**
  4. *Trà Quán Thành Đô: Gọi món, Khẩu vị & Lượng từ* (`要/想`, lượng từ `杯/壶/份`, phó từ mức độ `有点儿` vs `一点儿`).
  5. *Ga Cao Tốc: Thời gian, Phương vị & Trật tự Thời–Địa–Động* (Công thức `S + Time + 在 Place + V + O`, cấu trúc `从...到...`).
  6. *Thể Hoàn thành `了` & Kết cấu Bổ ngữ Kết quả* (Phân biệt `了1` hoàn thành và `了2` biến đổi trạng thái, `买到/听懂/看完`).
- **Chuẩn đầu ra Can-Do:** Chủ động gọi món và điều chỉnh khẩu vị ("ít cay, không đường"); hỏi cửa lên tàu, giờ khởi hành và xử lý sự cố nhỏ khi di chuyển độc lập tại Trung Quốc.

### Giai đoạn 3: Sắc Thái Ngữ Dụng & Xã Giao (人情世故) — CEFR B1 | HSK 3.0 Bậc 3
- **Thời lượng mục tiêu:** 120–150 giờ (8–10 tuần) | **Từ vựng hoạt động:** ~1.800–2.200 từ
- **Mục tiêu cốt lõi:** Thoát khỏi lối nói "sách giáo khoa", làm chủ sắc thái mặc cả, từ chối khéo, khen ngợi có chừng mực (văn hóa `面子 miànzi` — thể diện & `客气 kèqi` — khách sáo), kể chuyện kinh nghiệm và so sánh.
- **3 Học phần:**
  7. *Chợ Đêm Đèn Lồng: Mặc cả, So sánh `比` & Thiện cảm Xã giao* (Câu chữ `比`, tiểu từ `吧/嘛`, chiến lược mặc cả mềm mỏng).
  8. *Kể chuyện Kinh nghiệm (`过`) & Trạng thái Tiếp diễn (`着`)* (Phân biệt `去过` vs `去了`, miêu tả cảnh quan và thói quen).
  9. *Câu chữ `把` & Ngữ dụng Từ chối Khéo* (Chuyển tân ngữ xử lý, cách nói giảm nói tránh `可能有点儿...`, `不太方便`).
- **Chuẩn đầu ra Can-Do:** Tham gia hội thoại mở với người bản địa 10–15 phút; mặc cả tự nhiên mà vẫn giữ không khí vui vẻ; trình bày trải nghiệm cá nhân mạch lạc đúng ngữ pháp Hán ngữ.

### Giai đoạn 4: Tự Tin Công Sở & Văn Hóa Sâu (职场雅谈) — CEFR B2 | HSK 3.0 Bậc 4
- **Thời lượng mục tiêu:** 160–200 giờ (12 tuần) | **Từ vựng hoạt động:** ~3.200+ từ
- **Mục tiêu cốt lõi:** Giao tiếp công sở, kết nối đối tác (networking), trình bày quan điểm phản biện lịch sự, sử dụng thành ngữ bốn chữ (成语) và liên từ lập luận (`虽然...但是...`, `不但...而且...`, `既然...就...`).
- **3 Học phần:**
  10. *Quán Cà Phê Công Sở Thượng Hải: Kết nối Đối tác & Trao đổi Dự án* (Chủ đề – Thuyết, kính ngữ công sở `请多关照`, `辛苦了`).
  11. *Lập luận, So sánh Đa chiều & Phản biện Mềm* (Cấu trúc liên từ phức, cách đưa góp ý không làm mất thể diện đối tác).
  12. *Thành ngữ Đời sống & Nhịp điệu Phát ngôn Tự nhiên* (Ứng dụng thành ngữ tần suất cao như `入乡随俗`, `事半功倍`, làm chủ nhấn trọng âm câu và ngữ điệu).
- **Chuẩn đầu ra Can-Do:** Tự tin giới thiệu năng lực chuyên môn, bàn bạc hợp tác, hiểu ẩn ý giao tiếp trong môi trường làm việc Hoa ngữ và điều chỉnh thanh điệu–ngữ khí linh hoạt theo bối cảnh.

---

## 4. Thiết Kế Kịch Bản 5 Bối Cảnh Điện Ảnh (Cinematic Interactive Scripts)

Mỗi cảnh được thiết kế như một trích đoạn phim tương tác (5–7 lượt thoại), tích hợp **ít nhất 2 điểm lựa chọn ngữ dụng (branching choices)** đối chiếu giữa cách nói tự nhiên chuẩn bản ngữ, cách nói trang trọng/chấp nhận được, và lỗi "dịch word-by-word từ tiếng Việt" hay thiếu sắc thái văn hóa.

### Cảnh 1: Ngõ Cổ Bắc Kinh — Chào Hỏi & Làm Quen (`北京胡同的初见`)
- **Trình độ:** HSK 1 / CEFR A1 | **Bối cảnh:** Buổi sáng thu nắng vàng trong con ngõ cổ (胡同 hútòng) gần Hậu Hải, Bắc Kinh. Người học là Minh (越南留学生/du khách Việt Nam) gặp chú Vương (王大爷 — người Bắc Kinh gốc cởi mở) đang uống trà và dạo bộ.
- **Trọng tâm ngôn ngữ:** Biến điệu `你好 (ní hǎo)`, `您` (kính ngữ), `哪儿` (nhi hóa), `请多关照`, tránh trả lời cộc lốc kiểu dịch thẳng tiếng Việt.
- **Tóm tắt cấu trúc thoại (6 lượt + 2 điểm tương tác):**
  - Lượt 1 (王大爷): `小伙子，早上好！你是来北京旅游的吗？` (Chào cháu, buổi sáng tốt lành! Cháu đến Bắc Kinh du lịch à?)
  - **Điểm chọn 1 (Chào lại & giới thiệu mình là người Việt học tiếng Trung):**
    - Tối ưu (Lịch sự tự nhiên): `王大爷您好！我是越南人，刚来北京学中文。` (Dùng `您好`, giới thiệu gọn, ấm áp).
    - Chấp nhận được (Hơi cứng/thiếu kính ngữ): `你好！我从越南来，我在北京学习汉语。` (Đúng ngữ pháp nhưng dùng `你好` với người lớn tuổi hơi thiếu độ kính trọng).
    - Bẫy Việt (Lỗi trật tự + dùng từ): `*早上好！我学中文在北京，我是越南。` (Sai trật tự `在+Địa điểm` sau động từ, và thiếu `人` sau `越南`).
  - Lượt 2 (王大爷 khen tiếng Trung tốt, hỏi quê quán & ấn tượng Bắc Kinh): `哎呀，你的普通话说得真不错！刚来北京，还习惯吗？`
  - **Điểm chọn 2 (Đáp lại lời khen theo văn hóa khiêm tốn Trung Hoa — 谦虚):**
    - Tối ưu (Khiêm tốn tự nhiên): `哪里哪里，还差得远呢！北京的胡同特别有意思。` (Dùng `哪里哪里` khiêm tốn rất bản địa + mở rộng chủ đề).
    - Chấp nhận được (Phong cách hiện đại): `谢谢您夸奖，我还在努力练习呢！` (Lịch sự, hiện đại, giữ ngữ khí `呢`).
    - Bẫy Việt (Dịch thô dễ nghe hơi kiêu): `*谢谢，我觉得我说得很好。` (Trong giao tiếp Hán ngữ, đồng ý thẳng mình nói rất giỏi với bậc trưởng bối thường tạo cảm giác thiếu khiêm tốn).
  - Lượt 3–4 (Chú Vương vui vẻ mời cháu hôm nào ghé ngõ uống trà, chúc một ngày vui).

### Cảnh 2: Trà Quán Thành Đô — Gọi Món, Khẩu Vị & Số Đếm (`成都茶馆的午后`)
- **Trình độ:** HSK 2 / CEFR A2 | **Bối cảnh:** Trà quán truyền thống bằng tre (竹椅茶馆) giữa công viên Nhân Dân, Thành Đô. Người học gọi trà hoa nhài (茉莉花茶) và đồ ăn nhẹ Tứ Xuyên với cô phục vụ (服务员).
- **Trọng tâm ngôn ngữ:** Biến điệu `一` (`一壶 yì hú`, `一点儿 yìdiǎnr`, `一共 yígòng`), phân biệt `一点儿` vs `有点儿`, cách nói khẩu vị (`少放辣`, `不要太甜`), gọi tính tiền (`买单`).
- **Tóm tắt cấu trúc thoại (6 lượt + 2 điểm tương tác):**
  - Lượt 1 (服务员): `欢迎光临！请问两位想喝点儿什么茶？`
  - **Điểm chọn 1 (Gọi một ấm trà hoa nhài nóng và một phần đậu phụ Tứ Xuyên ít cay):**
    - Tối ưu: `麻烦来一壶热的茉莉花茶，再来一份小吃，请少放点儿辣。` (Dùng `麻烦`, `来一壶`, `少放点儿辣` chuẩn bản ngữ quán ăn).
    - Chấp nhận được: `我要一壶茉莉花茶和一份小吃，不要太辣。` (Đúng ý, dễ hiểu nhưng sắc thái gọi phục vụ hơi trực tiếp).
    - Bẫy Việt: `*我喝茶茉莉花一壶，辣一点儿不要。` (Sai hoàn toàn trật tự định ngữ và vị trí lượng từ).
  - Lượt 2 (Phục vụ xác nhận đồ uống, hỏi thêm đường/đá hoặc món ăn kèm, sau đó báo tổng tiền `一共六十八块钱`).
  - **Điểm chọn 2 (Hỏi thanh toán bằng mã QR & nhờ gói đồ mang về):**
    - Tối ưu: `请问可以扫码支付吗？另外，剩下的点心能帮我打包吗？` (Cực kỳ thực dụng tại Trung Quốc hiện đại: `扫码支付`, `打包`).
    - Chấp nhận được: `我用微信付钱，可以把这个带走吗？` (Tự nhiên, rõ ràng).
    - Bẫy Việt: `*我付钱手机可以吗？这个拿回家。` (Thiếu giới từ `用`, câu mệnh lệnh cộc lốc).

### Cảnh 3: Ga Tàu Cao Tốc — Hỏi Đường, Giờ Giấc & Xử Lý Tình Huống (`高铁站的疾风时刻`)
- **Trình độ:** HSK 2–3 / CEFR A2–B1 | **Bối cảnh:** Sảnh khởi hành rộng lớn đầy ánh sáng của Ga Nam Bắc Kinh (北京南站). Còn 25 phút nữa tàu cao tốc `G105` đi Thượng Hải chạy, người học cần hỏi nhân viên hướng dẫn (工作人员) cửa kiểm vé và cách đổi chỗ/đến cửa nhanh nhất.
- **Trọng tâm ngôn ngữ:** Trật tự `Thời gian + Địa điểm + Động từ`, cấu trúc `从...到...`, hỏi thời gian cần thiết (`大概要多长时间`), biển báo ga tàu (`检票口`, `候车室`, `站台`), biến điệu `不` (`不用谢 búyòng xiè`, `来不及 lái bu jí`).
- **Tóm tắt cấu trúc thoại (6 lượt + 2 điểm tương tác):**
  - Lượt 1 (Người học mở lời hỏi nhân viên; hoặc nhân viên hỏi cần giúp gì): `您好，请问有什么可以帮您？`
  - **Điểm chọn 1 (Hỏi cửa kiểm vé chuyến G105 đi Thượng Hải lúc 10:30 ở đâu):**
    - Tối ưu: `打扰一下，请问十点半去上海的 G105 次列车在哪个检票口检票？` (Định ngữ phức chuẩn `十点半去上海的 G105 次列车` + `在 + Địa điểm + Động từ`).
    - Chấp nhận được: `请问去上海的 G105 火车在哪里上车？` (Hiểu được nhưng dùng `火车` thay vì `高铁/列车`, thiếu thuật ngữ `检票口`).
    - Bẫy Việt: `*请问车 G105 去上海十点半检查票在哪儿？` (Ghép từ kiểu Việt, sai trật tự định ngữ và vị trí `在哪儿`).
  - Lượt 2 (Nhân viên chỉ cửa 14B tầng 2, nhắc sắp bắt đầu soát vé trong 10 phút nữa).
  - **Điểm chọn 2 (Hỏi đi bộ từ đây sang đó mất bao lâu, liệu có kịp mua chai nước không):**
    - Tối ưu: `从这儿走过去大概要几分钟？我现在去买瓶水还来得及吗？` (Dùng chuẩn `从...走过去`, `大概`, cấu trúc bổ ngữ khả năng `来得及`).
    - Chấp nhận được: `走到那里要多长时间？我可以买水吗？` (Đúng cơ bản nhưng thiếu sắc thái hỏi "có kịp giờ không").
    - Bẫy Việt: `*走去那里需要时间多少？我买水现在够时间吗？` (Dịch word-by-word từ "bao nhiêu thời gian" và "đủ thời gian không").

### Cảnh 4: Chợ Đêm Đèn Lồng — Mặc Cả & Thiện Cảm Xã Giao (`夜市灯火里的讨价还价`)
- **Trình độ:** HSK 3 / CEFR B1 | **Bối cảnh:** Chợ đêm rực rỡ đèn lồng đỏ với gian hàng đồ thủ công gốm sứ và quạt xếp thư pháp. Người học thương lượng giá với chị chủ sạp (摊主大姐) đầy duyên dáng.
- **Trọng tâm ngôn ngữ:** Cấu trúc so sánh `比`, cấu trúc `便宜一点儿`, `算了 / 交个朋友`, ngữ khí mềm `吧 / 嘛 / 呀`, nghệ thuật mặc cả giữ hòa khí (tránh chê đồ đắt một cách thô lỗ).
- **Tóm tắt cấu trúc thoại (6 lượt + 2 điểm tương tác):**
  - Lượt 1 (摊主大姐): `帅哥/美女，来看看这把手工折扇吧，纯竹子做的，送人特别体面！`
  - **Điểm chọn 1 (Khen quạt đẹp, hỏi giá và dò xem có thể giảm giá không):**
    - Tối ưu: `这把扇子的做工真精致！请问多少钱？要是买两把，能便宜点儿吗？` (Khen trước — giữ thể diện `面子`, dùng câu điều kiện `要是...` cực khéo).
    - Chấp nhận được: `这个扇子很好看，多少钱？可以打折吗？` (An toàn, dùng lượng từ `个` thay vì `把` — chưa tinh tế bằng `把` cho đồ có tay cầm).
    - Bẫy Việt: `*扇子这个很漂亮，价格多少？太贵了，减价吧！` (Chưa hỏi giá đã chê đắt + sai vị trí `这个` sau danh từ).
  - Lượt 2 (Chị chủ báo giá `一把八十，两把一百五`, nhấn mạnh hàng làm tay sắc nét hơn hàng chợ).
  - **Điểm chọn 2 (Mặc cả khéo xuống 120 tệ bằng lý do mua làm quà và tạo thiện cảm):**
    - Tối ưu: `大姐，我挺喜欢您这儿的东西，不过比我预算高了一点儿。一百二怎么样？就当交个朋友嘛！` (Dùng `比...高了一点儿`, gọi thân mật `大姐`, ngữ khí `嘛` mềm mỏng cực chuẩn bản xứ).
    - Chấp nhận được: `一百五十块还是有点儿贵，一百二十块可以吗？` (Rõ ràng, lịch sự ở mức trung tính).
    - Bẫy Việt: `*一百五贵比外面很多，我只买一百二，不卖我就走。` (Sai ngữ pháp `比` — `*贵比外面`, thái độ quá gay gắt làm mất thiện cảm).

### Cảnh 5: Quán Cà Phê Công Sở Thượng Hải — Kết Nối Đối Tác & Trao Đổi Dự Án (`上海陆家嘴的商务雅谈`)
- **Trình độ:** HSK 4 / CEFR B2 | **Bối cảnh:** Quán cà phê thiết kế tối giản nhìn ra đường chân trời Lục Gia Chủy (陆家嘴), Thượng Hải. Người học gặp chị Lâm (林总监 — Giám đốc Dự án đối tác Trung Quốc) để bàn về hợp tác mở rộng thị trường Việt Nam.
- **Trọng tâm ngôn ngữ:** Cấu trúc Đề–Thuyết (Topic-Comment), câu chữ `把`, liên từ lập luận (`虽然...但是...`, `不仅...而且...`), kính ngữ công sở (`久仰`, `请多指教`, `具体方案`), phản biện mềm giữ thể diện đối tác.
- **Tóm tắt cấu trúc thoại (6 lượt + 2 điểm tương tác):**
  - Lượt 1 (林总监): `你好，路上辛苦了！我们之前在邮件里沟通过，今天终于见面了。`
  - **Điểm chọn 1 (Đáp lời chào công sở chuyên nghiệp & giới thiệu tài liệu đã chuẩn bị):**
    - Tối ưu: `林总监您好，久仰大名！我已经把这次合作的具体方案整理好了，请您先过目。` (Dùng `久仰`, câu chữ `把` tự nhiên với bổ ngữ kết quả `整理好了`, kính ngữ `过目`).
    - Chấp nhận được: `林总监你好，很高兴认识你！我带来了合作方案，给你看一下。` (Đúng ý nhưng thiếu sắc thái trang trọng công sở B2).
    - Bẫy Việt: `*你好林总监，我很高兴见面你。我写了方案合作，你看看吧。` (Sai vị trí hô ngữ/lời chào, `*见面你` sai cách dùng động từ ly hợp `见面`, sai trật tự `方案合作`).
  - Lượt 2 (Chị Lâm xem qua đề xuất, khen ý tưởng hay nhưng lo ngại tiến độ 2 tháng hơi gấp — `时间上可能有点儿紧张`).
  - **Điểm chọn 2 (Phản biện mềm & đề xuất giải pháp hai giai đoạn bằng liên từ lập luận):**
    - Tối ưu: `您说得很有道理。虽然两个月确实比较紧，但是如果把项目分成两个阶段来推进，不仅能控制风险，而且更容易看到阶段性成果。` (Thừa nhận góc nhìn đối tác trước `您说得很有道理`, dùng cặp liên từ `虽然...但是...` + `不仅...而且...` + câu chữ `把` chuẩn B2).
    - Chấp nhận được: `我知道时间很紧，我们可以分成两步做，这样风险会小一些。` (Rõ ý nhưng cấu trúc còn đơn giản ở mức A2–B1).
    - Bẫy Việt: `*我觉得不紧张，因为我们很努力。如果分两步，一定没有问题。` (Phủ định trực diện nhận xét của đối tác — lỗi ngữ dụng nghiêm trọng trong văn hóa công sở Hoa ngữ).

---

## 5. Nguyên Tắc Học Chữ Hán Học Thuật (Chiết Tự Chuẩn Ngữ Văn Học)

Toàn bộ thẻ từ vựng trong `src/data/vocabulary.ts` tuân thủ 3 nguyên tắc của Văn tự học Hán ngữ (汉字学):
1. **Phân biệt rạch ròi Bộ thủ biểu nghĩa (意符 — Semantic Radical) và Thành phần biểu âm (声符 — Phonetic Component):** Ví dụ `请 (qǐng)` gồm `讠` (ngôn — lời nói, biểu nghĩa) + `青 (qīng)` (biểu âm); `茶 (chá)` gồm `艹` (thảo — thực vật) + `人` + `木` (cây).
2. **Nói KHÔNG với chiết tự bịa đặt (Anti-Folk-Etymology):** Không gán ghép nghĩa vô căn cứ cho nét chữ đã giản thể hóa; khi chữ giản thể (`听`, `汉`, `习`, `车`) khác chữ phồn thể (`聽`, `漢`, `習`, `車`), giải thích ngắn gọn nguồn gốc biến đổi tự hình để người học nhớ sâu bằng tư duy hệ thống.
3. **Liên kết âm Hán-Việt có kiểm soát:** Chỉ dẫn âm Hán-Việt tương ứng (ví dụ `茶` = trà, `请` = thỉnh, `解` = giải, `案` = án) làm "mỏ neo tri nhận" (cognitive anchor), đồng thời cảnh báo rõ các "bạn giả" (false friends) khi nghĩa hiện đại khác nghĩa Hán-Việt (ví dụ `便宜 piányi` = rẻ, không phải "tiện nghi"; `辛苦 xīnkǔ` = vất vả/cảm ơn đã khó nhọc; `打包 dǎbāo` = gói đồ ăn mang về).

---

*Tài liệu này là nền tảng học thuật trực tiếp điều phối dữ liệu trong `src/data/curriculum.ts`, `src/data/phonetics.ts`, `src/data/dialogues.ts`, và `src/data/vocabulary.ts`.*
