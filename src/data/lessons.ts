import type { GuidedLesson } from '../types/learning';

export const GUIDED_LESSONS: GuidedLesson[] = [
  /* ==========================================================================
   * CHẶNG 0 (A0): PHÁ BĂNG THANH ĐIỆU & PINYIN (4 BÀI)
   * ======================================================================== */
  {
    id: 'lesson-0-1',
    code: '0.1',
    stageId: 'stage-0',
    order: 1,
    level: 'A0',
    hskTag: 'A0 · Khởi động',
    titleVi: '4+1 Thanh điệu sống theo Ngũ độ Chao',
    titleZh: '声调启蒙',
    pinyinTitle: 'Shēngdiào qǐméng',
    durationMin: 15,
    objectiveVi:
      'Nghe phân biệt và phát âm chuẩn 4 thanh chính + thanh nhẹ theo thang cao độ Chao (55, 35, 214/21, 51) để nói tiếng Trung không bị lẫn giọng Việt.',
    step1Phonetics: {
      titleVi: 'Cảm nhận 4+1 đường cong thanh điệu',
      focusTipVi:
        'Giữ Thanh 1 [55] cao phẳng hơn thanh ngang Việt; Thanh 4 [51] rơi nhanh không tắc họng; Thanh 3 giữa câu chỉ hạ trầm [21].',
      toneIds: [1, 2, 3, 4, 5],
      quizIds: ['quiz-1', 'quiz-2', 'quiz-3', 'quiz-4'],
    },
    step2Core: {
      titleVi: '3 câu mở miệng & 3 Hán tự mỏ neo đầu tiên',
      phraseIds: ['phr-gr-1', 'phr-gr-3', 'phr-po-1'],
      vocabIds: ['voc-ma', 'voc-shui', 'voc-cha'],
      grammarTipVi:
        'Tiếng Trung không chia động từ theo ngôi/thì — chỉ cần giữ đúng thanh điệu là người bản xứ hiểu ngay.',
      formulaZh: 'Chủ ngữ + Động từ + Tân ngữ (我 喝 热茶)',
    },
    step3Practice: {
      titleVi: 'Kiểm tra tai nghe 4 thanh điệu',
      syntaxIds: [],
      quizIds: ['quiz-1', 'quiz-2', 'quiz-3', 'quiz-4', 'quiz-5', 'quiz-6'],
    },
    step4Output: {
      titleVi: 'Nghe nhạc nhập môn & Mini-HSKK Nhắc lại',
      mediaId: 'media-song-yueliang',
      hskkPrompt: {
        taskType: 'repeat',
        instructionVi: 'Nghe mẫu và đọc lại rõ 4 thanh điệu liên tiếp, giữ phẳng Thanh 1 và rơi gọn Thanh 4.',
        promptZh: '妈、麻、马、骂，我喝热茶。',
        promptPinyin: 'Mā, má, mǎ, mà, wǒ hē rè chá.',
        promptVi: 'Mẹ, gai, ngựa, mắng — tôi uống trà nóng.',
        sampleAnswerZh: '妈、麻、马、骂，我喝热茶。',
        sampleAnswerPinyin: 'Mā, má, mǎ, mà, wǒ hē rè chá.',
        sampleAnswerVi: 'Mẹ, gai, ngựa, mắng — tôi uống trà nóng.',
        toneNumbers: '1, 2, 3, 4, 3 1 4 2',
      },
    },
  },
  {
    id: 'lesson-0-2',
    code: '0.2',
    stageId: 'stage-0',
    order: 2,
    level: 'A0',
    hskTag: 'A0 · Biến điệu',
    titleVi: '3 Quy tắc biến điệu cốt lõi (T3+T3 · 一 · 不)',
    titleZh: '连读变调',
    pinyinTitle: 'Liándú biàndiào',
    durationMin: 15,
    objectiveVi:
      'Làm chủ biến điệu thực tế khi nói liền câu (你好 → ní hǎo, 不客气 → bú kèqi, 一共 → yígòng) để nghe tự nhiên ngay từ ngày đầu.',
    step1Phonetics: {
      titleVi: 'Bật công tắc biến điệu trong lời nói thật',
      focusTipVi:
        'Hai Thanh 3 liền nhau → chữ trước lên Thanh 2; 一 và 不 đứng trước Thanh 4 đều nâng lên Thanh 2 (yí, bú).',
      sandhiRuleIds: ['sandhi-t3-t3', 'sandhi-half-third', 'sandhi-yi', 'sandhi-bu'],
      quizIds: ['quiz-7', 'quiz-8', 'quiz-9'],
    },
    step2Core: {
      titleVi: 'Câu thực chiến chứa biến điệu tần suất cao',
      phraseIds: ['phr-gr-1', 'phr-gr-7', 'phr-po-2', 'phr-sh-6'],
      vocabIds: ['voc-nihao', 'voc-keyi', 'voc-yigong'],
      grammarTipVi:
        'Sách vở ghi nguyên thanh (nǐ hǎo), nhưng khi giao tiếp PHẢI biến điệu (ní hǎo) — nếu giữ nguyên 3+3 nghe sẽ bị khựng.',
      formulaZh: 'T3 + T3 → T2 + T3  |  一/不 + T4 → yí / bú',
    },
    step3Practice: {
      titleVi: 'Thử thách nhận diện biến điệu',
      syntaxIds: [],
      quizIds: ['quiz-7', 'quiz-8', 'quiz-9', 'quiz-10', 'quiz-11', 'quiz-12'],
    },
    step4Output: {
      titleVi: 'Nghe điệp khúc "Bạn Bè" (4 biến điệu 一) & Mini-HSKK',
      mediaId: 'media-song-pengyou',
      hskkPrompt: {
        taskType: 'repeat',
        instructionVi: 'Đọc liền mạch câu sau, chú ý biến điệu ở 你好 (ní hǎo) và 一共 (yígòng), giữ nguyên bù ở 不好意思.',
        promptZh: '你好，不好意思，一共多少钱？',
        promptPinyin: 'Nǐ hǎo, bù hǎoyìsi, yígòng duōshao qián?',
        promptVi: 'Xin chào, ngại quá, tổng cộng bao nhiêu tiền ạ?',
        sampleAnswerZh: '你好，不好意思，一共多少钱？',
        sampleAnswerPinyin: 'Nǐ hǎo, bù hǎoyìsi, yígòng duōshao qián?',
        sampleAnswerVi: 'Xin chào, ngại quá, tổng cộng bao nhiêu tiền ạ?',
        toneNumbers: '3(→2) 3, 4 3-4-5, 1(→2)-4 1-5 2',
      },
    },
  },
  {
    id: 'lesson-0-3',
    code: '0.3',
    stageId: 'stage-0',
    order: 3,
    level: 'A0',
    hskTag: 'A0 · Phụ âm tắc',
    titleVi: 'Âm bật hơi & không bật hơi (b/p · d/t · g/k)',
    titleZh: '送气对比',
    pinyinTitle: 'Sòngqì duìbǐ',
    durationMin: 15,
    objectiveVi:
      'Xóa lỗi ánh xạ phụ âm kiểu Việt: b/d/g là âm vô thanh không bật hơi (/p, t, k/), còn p/t/k bật luồng khí mạnh (/pʰ, tʰ, kʰ/).',
    step1Phonetics: {
      titleVi: 'Tập 3 cặp đối lập bật hơi kinh điển',
      focusTipVi:
        'Đặt tờ giấy mỏng trước miệng 3 cm: đọc b/d/g giấy đứng yên; đọc p/t/k giấy phải bay mạnh ra trước.',
      phonemeIds: ['ph-b', 'ph-p', 'ph-d', 'ph-t', 'ph-g', 'ph-k'],
    },
    step2Core: {
      titleVi: 'Câu ngắn luyện bật hơi p, t, k tự nhiên',
      phraseIds: ['phr-po-4', 'phr-po-7', 'phr-sh-4'],
      vocabIds: ['voc-xihuan', 'voc-kafei', 'voc-pianyi', 'voc-tang'],
      grammarTipVi:
        'Trong tiếng Trung, tính từ đứng làm vị ngữ thường đi kèm phó từ mức độ (很, 真, 特别) chứ ít đứng trơ một mình.',
      formulaZh: 'Chủ ngữ + 很 / 特别 + Tính từ (味道特别好)',
    },
    step3Practice: {
      titleVi: 'Ghép câu công cụ & kiểm tra thính giác',
      syntaxIds: ['syn-ex-4'],
      quizIds: ['quiz-2', 'quiz-4', 'quiz-8'],
    },
    step4Output: {
      titleVi: 'Nghe "Điềm Mật Mật" & Mini-HSKK Bật hơi',
      mediaId: 'media-song-tianmimi',
      hskkPrompt: {
        taskType: 'repeat',
        instructionVi: 'Đọc rõ đối lập bật hơi k (咖啡), t (特别) và không bật hơi b (杯, 别), g (贵).',
        promptZh: '这杯咖啡不贵，味道特别好。',
        promptPinyin: 'Zhè bēi kāfēi bú guì, wèidào tèbié hǎo.',
        promptVi: 'Ly cà phê này không đắt, hương vị cực kỳ ngon.',
        sampleAnswerZh: '这杯咖啡不贵，味道特别好。',
        sampleAnswerPinyin: 'Zhè bēi kāfēi bú guì, wèidào tèbié hǎo.',
        sampleAnswerVi: 'Ly cà phê này không đắt, hương vị cực kỳ ngon.',
        toneNumbers: '4 1 1-1 4(→2) 4, 4-4 4-2 3',
      },
    },
  },
  {
    id: 'lesson-0-4',
    code: '0.4',
    stageId: 'stage-0',
    order: 4,
    level: 'A0',
    hskTag: 'A0 · Xuýt & ü',
    titleVi: '3 Nhóm âm xuýt (z · zh · j) & Nguyên âm tròn môi ü',
    titleZh: '平翘舌与撮口',
    pinyinTitle: 'Píngqiàoshé yǔ cuōkǒu',
    durationMin: 18,
    objectiveVi:
      'Tách bạch 3 nhóm phụ âm khó nhất với người Việt (đầu lưỡi z/c/s, quặt lưỡi zh/ch/sh/r, mặt lưỡi j/q/x) và khóa chuẩn khẩu hình nguyên âm ü /y/.',
    step1Phonetics: {
      titleVi: 'Bản đồ 3 dãy xuýt + nguyên âm tròn môi /y/',
      focusTipVi:
        'ü /y/: giữ lưỡi chữ "i", chu tròn môi chặt và KHÓA môi (không trượt thành "uy"). Sau z/c/s, zh/ch/sh/r chữ -i không đọc là "i"!',
      phonemeIds: ['ph-z', 'ph-c', 'ph-zh', 'ph-ch', 'ph-sh', 'ph-r', 'ph-j', 'ph-q', 'ph-x', 'ph-u-umlaut', 'ph-apical-i'],
    },
    step2Core: {
      titleVi: 'Ứng dụng âm xuýt & ü vào câu đời thực',
      phraseIds: ['phr-gr-6', 'phr-tr-2', 'phr-sh-1'],
      vocabIds: ['voc-qu', 'voc-lvyou', 'voc-qing', 'voc-xiexie'],
      grammarTipVi:
        'Học xong 4 bài A0 là bạn đã giải mã xong 100% hệ thống phát âm Phổ thông — sẵn sàng bước vào giao tiếp thực chiến Chặng 1!',
      formulaZh: 'Chủ ngữ + [Thời gian] + 在 [Địa điểm] + Động từ',
    },
    step3Practice: {
      titleVi: 'Ghép câu trật tự vàng đầu tiên',
      syntaxIds: ['syn-ex-1'],
      quizIds: ['quiz-3', 'quiz-6', 'quiz-11'],
    },
    step4Output: {
      titleVi: 'Thưởng thức "Đi Đến Nơi Có Gió" & Mini-HSKK',
      mediaId: 'media-movie-youfeng',
      hskkPrompt: {
        taskType: 'repeat',
        instructionVi: 'Phân biệt rõ tròn môi /y/ ở 去 (qù), 旅 (lǚ) và đối lập đầu lưỡi 四 (sì) vs quặt lưỡi 十 (shí).',
        promptZh: '我想去北京旅游，四是四，十是十。',
        promptPinyin: 'Wǒ xiǎng qù Běijīng lǚyóu, sì shì sì, shí shì shí.',
        promptVi: 'Tôi muốn đi Bắc Kinh du lịch; bốn là bốn, mười là mười.',
        sampleAnswerZh: '我想去北京旅游，四是四，十是十。',
        sampleAnswerPinyin: 'Wǒ xiǎng qù Běijīng lǚyóu, sì shì sì, shí shì shí.',
        sampleAnswerVi: 'Tôi muốn đi Bắc Kinh du lịch; bốn là bốn, mười là mười.',
        toneNumbers: '3(→2) 3 4 3-1 3-2, 4 4 4, 2 4 2',
      },
    },
  },

  /* ==========================================================================
   * CHẶNG 1 (A1): GIAO TIẾP CƠ BẢN & KẾT BẠN ĐỜI THỰC (6 BÀI)
   * ======================================================================== */
  {
    id: 'lesson-1-1',
    code: '1.1',
    stageId: 'stage-1',
    order: 5,
    level: 'A1',
    hskTag: 'HSK 1 · Kết bạn',
    titleVi: 'Chào hỏi, Xưng hô & Kết bạn tự nhiên',
    titleZh: '初见结友',
    pinyinTitle: 'Chūjiàn jiéyǒu',
    durationMin: 18,
    objectiveVi:
      'Tự tin mở lời chào đúng tôn ti (您/你), giới thiệu quốc tịch–công việc–sở thích (nghệ thuật, đầu tư, tự do) và xin WeChat kết bạn.',
    step1Phonetics: {
      titleVi: 'Thanh nhẹ xã giao & Mặt lưỡi q/x',
      focusTipVi:
        'Giữ thanh nhẹ tự nhiên ở 认识 (rènshi), 谢谢 (xièxie), 客气 (kèqi), 朋友 (péngyou) để giọng nói thân thiện như người bản xứ.',
      toneIds: [2, 3, 5],
      sandhiRuleIds: ['sandhi-t3-t3'],
      phonemeIds: ['ph-x', 'ph-q'],
    },
    step2Core: {
      titleVi: 'Bộ câu chào hỏi, giới thiệu & kết nối WeChat',
      phraseIds: ['phr-gr-2', 'phr-gr-4', 'phr-gr-5', 'phr-gr-6', 'phr-da-6', 'phr-da-9'],
      vocabIds: ['voc-nin', 'voc-renshi', 'voc-pengyou', 'voc-xiexie', 'voc-duibuqi', 'voc-weixin', 'voc-keqi', 'voc-xiguan'],
      grammarTipVi:
        'Giới thiệu nghề nghiệp tự nhiên bằng khung: 我是做 [Ngành nghề] 的，平时喜欢 [Sở thích]. Luôn có 人 sau tên nước (越南人).',
      formulaZh: '我是越南人，做…的，平时喜欢…',
    },
    step3Practice: {
      titleVi: 'Lắp ghép câu giới thiệu & bối cảnh',
      syntaxIds: ['syn-ex-13', 'syn-ex-1'],
    },
    step4Output: {
      titleVi: 'Thực chiến Ngõ Cổ Bắc Kinh & Mini-HSKK Hỏi–Đáp',
      sceneId: 'scene-beijing-hutong',
      mediaId: 'media-movie-naxienian',
      hskkPrompt: {
        taskType: 'qa',
        instructionVi: 'Nghe câu hỏi làm quen rồi trả lời tự nhiên (tên/quốc tịch, công việc và sở thích của bạn).',
        promptZh: '你好！请问你是哪里人？平时喜欢做什么？',
        promptPinyin: 'Nǐ hǎo! Qǐngwèn nǐ shì nǎlǐ rén? Píngshí xǐhuan zuò shénme?',
        promptVi: 'Xin chào! Cho hỏi bạn là người ở đâu? Bình thường bạn thích làm gì?',
        sampleAnswerZh: '您好！我是越南人，做设计和投资的，平时喜欢看展、喝咖啡。很高兴认识您！',
        sampleAnswerPinyin: 'Nín hǎo! Wǒ shì Yuènán rén, zuò shèjì hé tóuzī de, píngshí xǐhuan kànzhǎn, hē kāfēi. Hěn gāoxìng rènshi nín!',
        sampleAnswerVi: 'Chào anh/chị! Tôi là người Việt Nam, làm về thiết kế và đầu tư, bình thường thích xem triển lãm và uống cà phê. Rất vui được quen biết!',
        toneNumbers: '2 3! 3 4 4-2 2, 4 4-4 2 2-1 5, 2-2 3-5 4-3, 1 1-1. 3 1-4 4-5 2!',
      },
    },
  },
  {
    id: 'lesson-1-2',
    code: '1.2',
    stageId: 'stage-1',
    order: 6,
    level: 'A1',
    hskTag: 'HSK 1 · Thanh toán',
    titleVi: 'Số đếm, Tiền tệ & Thanh toán Alipay / WeChat',
    titleZh: '扫码支付',
    pinyinTitle: 'Sǎomǎ zhīfù',
    durationMin: 18,
    objectiveVi:
      'Hỏi giá, nghe hiểu con số tiền tệ (块), dùng 两 trước lượng từ và tự tin quét mã thanh toán Alipay / WeChat khi du lịch Trung Quốc.',
    step1Phonetics: {
      titleVi: 'Biến điệu 一 (一共/一杯) & Bật hơi k/q',
      focusTipVi:
        'Chú ý 扫码 (sáomǎ) và 可以 (kéyǐ) đều là T3+T3; 一共 đọc yígòng (T2+T4); 块 (kuài) bật hơi k mạnh.',
      sandhiRuleIds: ['sandhi-yi', 'sandhi-t3-t3'],
      phonemeIds: ['ph-k', 'ph-q', 'ph-z'],
    },
    step2Core: {
      titleVi: 'Câu hỏi giá & thanh toán không tiền mặt',
      phraseIds: ['phr-sh-1', 'phr-sh-5', 'phr-sh-6', 'phr-sh-8'],
      vocabIds: ['voc-duoshao', 'voc-kuai', 'voc-saoma', 'voc-zhifubao', 'voc-yigong', 'voc-touzi', 'voc-shichang'],
      grammarTipVi:
        'Đặt phương tiện thanh toán (用支付宝 / 用微信) TRƯỚC động từ 付钱; số 2 đi kèm lượng từ luôn dùng 两 (两杯, 两个).',
      formulaZh: '我用 [支付宝 / 微信] 付钱  |  这两杯一共多少钱？',
    },
    step3Practice: {
      titleVi: 'Lắp ghép câu hỏi giá & thanh toán',
      syntaxIds: ['syn-ex-14', 'syn-ex-4'],
    },
    step4Output: {
      titleVi: 'Thực chiến thanh toán QR & Mini-HSKK Hỏi–Đáp',
      sceneId: 'scene-chengdu-teahouse',
      hskkPrompt: {
        taskType: 'qa',
        instructionVi: 'Thu ngân báo tổng hóa đơn — hãy hỏi quét mã và xác nhận trả bằng Alipay.',
        promptZh: '您好，这两杯一共六十八块，您怎么支付？',
        promptPinyin: 'Nín hǎo, zhè liǎng bēi yígòng liùshíbā kuài, nín zěnme zhīfù?',
        promptVi: 'Chào anh/chị, hai ly này tổng cộng 68 tệ, mình thanh toán thế nào ạ?',
        sampleAnswerZh: '请问可以扫码吗？我用支付宝付，谢谢！',
        sampleAnswerPinyin: 'Qǐngwèn kěyǐ sǎomǎ ma? Wǒ yòng Zhīfùbǎo fù, xièxie!',
        sampleAnswerVi: 'Xin hỏi có thể quét mã không? Tôi thanh toán bằng Alipay, cảm ơn!',
        toneNumbers: '3-4 3(→2)-3 3(→2)-3 5? 3 4 1-4-3 4, 4-5!',
      },
    },
  },
  {
    id: 'lesson-1-3',
    code: '1.3',
    stageId: 'stage-1',
    order: 7,
    level: 'A1',
    hskTag: 'HSK 1–2 · Ẩm thực',
    titleVi: 'Ẩm thực, Cà phê & Gọi món theo khẩu vị',
    titleZh: '茶馆咖啡',
    pinyinTitle: 'Cháguǎn kāfēi',
    durationMin: 20,
    objectiveVi:
      'Gọi trà, cà phê Latte, món địa phương, tùy chỉnh khẩu vị (ít cay, ít đá, không đường), gọi tính tiền (买单) và đóng gói mang về (打包).',
    step1Phonetics: {
      titleVi: 'Biến điệu 一/不 khi gọi món & Phụ âm ch/c/t',
      focusTipVi:
        'Đối chiếu ngay trong một câu: 一杯 yì bēi (T4) vs 一份 yí fèn (T2); 不要 búyào (T2); 菜 bật hơi c /tsʰ/ và 茶 bật hơi ch /ʈʂʰ/.',
      sandhiRuleIds: ['sandhi-yi', 'sandhi-bu'],
      phonemeIds: ['ph-ch', 'ph-c', 'ph-t'],
    },
    step2Core: {
      titleVi: 'Trọn bộ câu gọi món tại quán trà & quán cà phê',
      phraseIds: ['phr-dn-1', 'phr-dn-2', 'phr-dn-3', 'phr-dn-4', 'phr-dn-5', 'phr-dn-6', 'phr-dn-7', 'phr-dn-8'],
      vocabIds: ['voc-cha', 'voc-kafei', 'voc-natie', 'voc-caidan', 'voc-la', 'voc-tang', 'voc-haochi', 'voc-maidan', 'voc-dabao'],
      grammarTipVi:
        'Định ngữ tính chất (热的, 少冰) luôn đứng TRƯỚC tên đồ uống (热的茉莉花茶, 少冰拿铁); mở lời bằng 麻烦来… nghe cực bản địa.',
      formulaZh: '麻烦来 + [Số lượng] + [Khẩu vị] + [Món]，不要 / 少放…',
    },
    step3Practice: {
      titleVi: 'Lắp ghép câu gọi trà & cà phê chuẩn trật tự',
      syntaxIds: ['syn-ex-3', 'syn-ex-15'],
    },
    step4Output: {
      titleVi: 'Thực chiến Trà Quán Thành Đô & Mini-HSKK Gọi món',
      sceneId: 'scene-chengdu-teahouse',
      hskkPrompt: {
        taskType: 'qa',
        instructionVi: 'Nhân viên mời gọi đồ — hãy gọi 1 ly Latte ít đá không đường và 1 phần ăn vặt ít cay.',
        promptZh: '欢迎光临！请问您今天想喝点儿什么？',
        promptPinyin: 'Huānyíng guānglín! Qǐngwèn nín jīntiān xiǎng hē diǎnr shénme?',
        promptVi: 'Chào mừng quý khách! Xin hỏi hôm nay mình muốn uống gì ạ?',
        sampleAnswerZh: '麻烦来一杯少冰拿铁，不要糖；再来一份小吃，请少放点儿辣。',
        sampleAnswerPinyin: 'Máfan lái yì bēi shǎo bīng nátiě, búyào táng; zài lái yí fèn xiǎochī, qǐng shǎo fàng diǎnr là.',
        sampleAnswerVi: 'Phiền cho một ly Latte ít đá, không đường; thêm một phần đồ ăn vặt nữa, xin cho ít cay một chút.',
        toneNumbers: '2-5 2 1(→4) 1 3 1 2-3, 4(→2)-4 2; 4 2 1(→2) 4 3-1, 3(→2) 3 4 3 4.',
      },
    },
  },
  {
    id: 'lesson-1-4',
    code: '1.4',
    stageId: 'stage-1',
    order: 8,
    level: 'A1',
    hskTag: 'HSK 1–2 · Du lịch',
    titleVi: 'Di chuyển, Tàu cao tốc, Didi & Khách sạn',
    titleZh: '自在出行',
    pinyinTitle: 'Zìzài chūxíng',
    durationMin: 20,
    objectiveVi:
      'Tự túc di chuyển hoàn toàn tại Trung Quốc & Đài Loan: hỏi đường tàu điện ngầm, soát vé tàu cao tốc, đặt xe Didi và check-in khách sạn.',
    step1Phonetics: {
      titleVi: 'Bán tam thanh trong tên địa danh & Quặt lưỡi zh',
      focusTipVi:
        '站 (zhàn) uốn lưỡi rõ; 高铁 (gāotiě) dùng tắc vô thanh /k/ ở 高 và bật hơi t /tʰ/ ở 铁; 预订 (yùdìng) khóa tròn môi /y/.',
      sandhiRuleIds: ['sandhi-half-third'],
      phonemeIds: ['ph-zh', 'ph-g', 'ph-u-umlaut'],
    },
    step2Core: {
      titleVi: 'Bộ câu hỏi đường, gọi Didi & nhận phòng khách sạn',
      phraseIds: ['phr-tr-1', 'phr-tr-2', 'phr-tr-3', 'phr-tr-5', 'phr-tr-6', 'phr-tr-8', 'phr-tr-9', 'phr-tr-10'],
      vocabIds: ['voc-gaotie', 'voc-ditie', 'voc-zhan', 'voc-jianpiao', 'voc-jiudian', 'voc-ruzhu', 'voc-dache', 'voc-fujin', 'voc-huzhao', 'voc-laideji', 'voc-hutong'],
      grammarTipVi:
        'Câu hỏi tồn tại đặt địa điểm lên trước 有 (附近有地铁站吗？); câu hỏi nơi thực hiện hành động đặt 在哪儿 TRƯỚC động từ.',
      formulaZh: '[Địa điểm] + 有…吗？  |  从 A 走过去大概要几分钟？',
    },
    step3Practice: {
      titleVi: 'Lắp ghép câu hỏi đường & nhà ga',
      syntaxIds: ['syn-ex-2', 'syn-ex-6', 'syn-ex-7', 'syn-ex-16'],
    },
    step4Output: {
      titleVi: 'Thực chiến Ga Tàu Cao Tốc & Mini-HSKK Du lịch',
      sceneId: 'scene-highspeed-rail',
      hskkPrompt: {
        taskType: 'qa',
        instructionVi: 'Bạn vừa tới khách sạn — hãy nói làm thủ tục nhận phòng và hỏi thăm đường tới bảo tàng mỹ thuật.',
        promptZh: '您好，欢迎入住！请问有什么可以帮您？',
        promptPinyin: 'Nín hǎo, huānyíng rùzhù! Qǐngwèn yǒu shénme kěyǐ bāng nín?',
        promptVi: 'Xin chào, chào mừng đến nhận phòng! Tôi có thể giúp gì cho anh/chị ạ?',
        sampleAnswerZh: '您好，我预订了房间，现在办理入住。请问附近有地铁站吗？从这儿打车大概要几分钟？',
        sampleAnswerPinyin: 'Nín hǎo, wǒ yùdìng le fángjiān, xiànzài bànlǐ rùzhù. Qǐngwèn fùjìn yǒu dìtiězhàn ma? Cóng zhèr dǎchē dàgài yào jǐ fēnzhōng?',
        sampleAnswerVi: 'Xin chào, tôi đã đặt phòng rồi, giờ làm thủ tục nhận phòng. Xin hỏi gần đây có ga tàu điện ngầm không? Từ đây gọi xe mất khoảng mấy phút?',
        toneNumbers: '2 3, 3 4-4 5 2-1, 4-4 4-3 4-4. 3-4 4-4 3 4-3-4 5? 2 4 3-1 4-4 4 3 1-1?',
      },
    },
  },
  {
    id: 'lesson-1-5',
    code: '1.5',
    stageId: 'stage-1',
    order: 9,
    level: 'A1',
    hskTag: 'HSK 2 · Nghệ thuật & Mua sắm',
    titleVi: 'Mua sắm, Phòng tranh & Mặc cả tinh tế',
    titleZh: '画廊逛街',
    pinyinTitle: 'Huàláng guàngjiē',
    durationMin: 20,
    objectiveVi:
      'Khen ngợi tinh tế khi ghé studio nghệ thuật/triển lãm/tiệm thủ công, dùng câu so sánh 比 và mặc cả giữ hòa khí (面子).',
    step1Phonetics: {
      titleVi: 'Bật hơi p (便宜) & Sắc thái mềm ngữ khí 嘛',
      focusTipVi:
        '便宜 đọc bật hơi mạnh piányi (2-5); 展览 (T3+T3) đọc zhánlǎn; 就当 đọc Thanh 4 (jiù dàng = coi như).',
      sandhiRuleIds: ['sandhi-bu', 'sandhi-t3-t3'],
      phonemeIds: ['ph-p', 'ph-sh', 'ph-j'],
    },
    step2Core: {
      titleVi: 'Câu khen thiết kế, xem triển lãm & mặc cả mềm',
      phraseIds: ['phr-sh-2', 'phr-sh-3', 'phr-sh-4', 'phr-sh-7', 'phr-sh-9'],
      vocabIds: ['voc-shanzi', 'voc-pianyi', 'voc-gui', 'voc-dazhe', 'voc-liwu', 'voc-yusuan', 'voc-yishu', 'voc-zhanlan', 'voc-sheji', 'voc-linggan', 'voc-shuangkuai'],
      grammarTipVi:
        'Câu so sánh đặt 比 + B TRƯỚC tính từ và mức chênh lệch ở SAU tính từ (比我预算高了一点儿); tuyệt đối không thêm 很!',
      formulaZh: 'A + 比 + B + Tính từ + 一点儿  |  就当交个朋友嘛！',
    },
    step3Practice: {
      titleVi: 'Lắp ghép câu so sánh 比 & nhận xét nghệ thuật',
      syntaxIds: ['syn-ex-5', 'syn-ex-17', 'syn-ex-11'],
    },
    step4Output: {
      titleVi: 'Thực chiến Chợ Đêm + "Sứ Thanh Hoa" & Mini-HSKK',
      sceneId: 'scene-night-market',
      mediaId: 'media-song-qinghuaci',
      hskkPrompt: {
        taskType: 'qa',
        instructionVi: 'Khen món đồ thủ công tinh tế trước, rồi mặc cả mềm mỏng bằng lý do ngân sách.',
        promptZh: '这件手工瓷器很适合送朋友，一百五怎么样？',
        promptPinyin: 'Zhè jiàn shǒugōng cíqì hěn shìhé sòng péngyou, yìbǎi wǔ zěnmeyàng?',
        promptVi: 'Món đồ gốm thủ công này rất hợp tặng bạn, 150 tệ thế nào?',
        sampleAnswerZh: '这个设计很有灵感！不过比我预算高了一点儿，一百二怎么样？就当交个朋友嘛！',
        sampleAnswerPinyin: 'Zhège shèjì hěn yǒu línggǎn! Búguò bǐ wǒ yùsuàn gāo le yìdiǎnr, yìbǎi èr zěnmeyàng? Jiù dàng jiāo ge péngyou ma!',
        sampleAnswerVi: 'Thiết kế này rất giàu cảm hứng! Cơ mà cao hơn ngân sách của tôi một chút, 120 tệ được không? Cứ coi như kết bạn đi mà!',
        toneNumbers: '4-5 4-4 3(→2) 3 2-3! 4(→2)-4 3(→2) 3 4-4 1 5 1(→4)-3, 1(→4)-3 4 3-5-4? 4 4 1 5 2-5 5!',
      },
    },
  },
  {
    id: 'lesson-1-6',
    code: '1.6',
    stageId: 'stage-1',
    order: 10,
    level: 'A1',
    hskTag: 'HSK 2 · Mini-HSKK',
    titleVi: 'Câu "Cứu Nguy" & Tổng duyệt Mini-HSKK Sơ cấp',
    titleZh: '自信开口',
    pinyinTitle: 'Zìxìn kāikǒu',
    durationMin: 22,
    objectiveVi:
      'Làm chủ bộ câu "cứu nguy" khi nghe không kịp (没听懂, 说慢一点儿, 再说一遍) và hoàn thành bài nói ngắn 30 giây chuẩn HSKK Sơ cấp!',
    step1Phonetics: {
      titleVi: 'Tổng ôn Thanh điệu, Biến điệu & Âm mũi -n/-ng',
      focusTipVi:
        'Giữ nhịp nói chậm rãi, tròn chữ; tách bạch 听 (tīng -ng) với 新 (xīn -n) và đặt 一点儿 SAU tính từ (慢一点儿).',
      toneIds: [1, 2, 3, 4, 5],
      sandhiRuleIds: ['sandhi-t3-t3', 'sandhi-yi', 'sandhi-bu'],
      phonemeIds: ['ph-n-ng'],
    },
    step2Core: {
      titleVi: 'Bộ câu phản xạ cứu nguy & giao lưu chuyên sâu',
      phraseIds: ['phr-da-1', 'phr-da-2', 'phr-da-3', 'phr-da-4', 'phr-da-5', 'phr-da-7', 'phr-da-8', 'phr-po-5', 'phr-po-6'],
      vocabIds: ['voc-tingdong', 'voc-man', 'voc-dagai', 'voc-liaotian', 'voc-ziyou', 'voc-goutong', 'voc-fangan', 'voc-zhengli', 'voc-fengxian', 'voc-jieduan'],
      grammarTipVi:
        'Động từ ly hợp (见面, 聊天) dùng 和/跟 + [Ai] đặt TRƯỚC động từ; thể kinh nghiệm 过 kể trải nghiệm đã từng qua.',
      formulaZh: '请您说慢一点儿  |  和朋友聊天  |  我之前沟通过',
    },
    step3Practice: {
      titleVi: 'Lắp ghép câu cứu nguy, kinh nghiệm & ly hợp',
      syntaxIds: ['syn-ex-18', 'syn-ex-8', 'syn-ex-9'],
    },
    step4Output: {
      titleVi: 'Thượng Hải Giao Lưu + "Trùng Khánh Sâm Lâm" & Mini-HSKK Tự sự',
      sceneId: 'scene-shanghai-studio',
      mediaId: 'media-movie-chongqing',
      hskkPrompt: {
        taskType: 'mini-speech',
        instructionVi:
          'Bài thi nói ngắn 30 giây kiểu HSKK Sơ cấp: Tự giới thiệu tên, quốc tịch, công việc tự do/nghệ thuật/tài chính, sở thích và lời chào khiêm tốn.',
        promptZh: '请你用中文介绍一下自己、你的工作和爱好。',
        promptPinyin: 'Qǐng nǐ yòng Zhōngwén jièshào yíxià zìjǐ, nǐ de gōngzuò hé àihào.',
        promptVi: 'Hãy dùng tiếng Trung giới thiệu ngắn về bản thân, công việc và sở thích của bạn.',
        sampleAnswerZh:
          '大家好！我叫阿明，是越南人，目前做自由职业。我喜欢艺术、旅行和喝咖啡，很期待去中国交新朋友。如果我说得不对，请多指教！',
        sampleAnswerPinyin:
          'Dàjiā hǎo! Wǒ jiào Āmíng, shì Yuènán rén, mùqián zuò zìyóu zhíyè. Wǒ xǐhuan yìshù, lǚxíng hé hē kāfēi, hěn qīdài qù Zhōngguó jiāo xīn péngyou. Rúguǒ wǒ shuō de bú duì, qǐng duō zhǐjiào!',
        sampleAnswerVi:
          'Chào mọi người! Tôi tên là Minh, người Việt Nam, hiện làm nghề tự do. Tôi thích nghệ thuật, du lịch và uống cà phê, rất mong được đến Trung Quốc kết bạn mới. Nếu tôi nói chưa đúng, mong được chỉ bảo thêm!',
        toneNumbers:
          '4-1 3! 3 4 1-2, 4 4-2 2, 4-2 4 4-2 2-4. 3(→2) 3-5 4-4, 3-2 2 1 1-1, 3 1-4 4 1-2 1 1 2-5. 2-3(→2) 3 1 5 4(→2) 4, 3 1 3-4!',
      },
    },
  },
];
