import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  AudioLines,
  ChevronDown,
  Clock,
  Film,
  Layers,
  MessageSquareQuote,
  Volume2,
} from 'lucide-react';
import type { AppSection, MethodologyPillar, NavigationPayload } from '../types/learning';
import { METHODOLOGY_PILLARS } from '../data/curriculum';
import { speakMandarin } from '../utils/audioEngine';
import { InkWashDivider } from './CinemaArt';

export interface AcademicFrameworkViewProps {
  onNavigate: (section: AppSection, payload?: NavigationPayload) => void;
}

type ContrastDomain = 'phonetics' | 'syntax' | 'pragmatics';

interface ContrastCheatItem {
  id: string;
  domain: ContrastDomain;
  titleVi: string;
  wrongShort: string;
  correctZh: string;
  correctPinyin: string;
  meaningVi: string;
  detailVi: string;
  targetSection: AppSection;
  targetPayload?: NavigationPayload;
  ctaLabel: string;
}

const CONTRAST_ITEMS: ContrastCheatItem[] = [
  /* --- Ngữ âm --- */
  {
    id: 'trap-t3-half',
    domain: 'phonetics',
    titleVi: 'Bán tam thanh [21] & Biến điệu T3+T3',
    wrongShort: 'Đọc *nǐ [214] + hǎo [214] uốn đuôi từng chữ',
    correctZh: '老师好，你好',
    correctPinyin: 'lǎoshī [21+55] · ní hǎo [35+214]',
    meaningVi: 'Chào thầy/cô, xin chào',
    detailVi:
      'Khoảng 80% Thanh 3 giữa câu chỉ hạ trầm [21] không uốn lên; hai Thanh 3 liền nhau bắt buộc đổi thành T2 + T3.',
    targetSection: 'phonetics',
    targetPayload: { phoneticsTab: 'sandhi' },
    ctaLabel: 'Mở Xưởng Biến Điệu',
  },
  {
    id: 'trap-t4-huyen',
    domain: 'phonetics',
    titleVi: 'Thanh 4 [51] ≠ thanh huyền / thanh nặng',
    wrongShort: 'Đọc *mà 骂 thấp như "mà" hoặc tắc cổ như "mạ"',
    correctZh: '不对，谢谢',
    correctPinyin: 'bú duì [35+51] · xièxie [51+1]',
    meaningVi: 'Không đúng, cảm ơn',
    detailVi:
      'Thanh 4 khởi cao ngang Thanh 1 (mức 5) rồi thả rơi dứt khoát xuống đáy (mức 1), không siết cổ họng.',
    targetSection: 'phonetics',
    targetPayload: { phoneticsTab: 'tones' },
    ctaLabel: 'Nghe biểu đồ Thanh 4',
  },
  {
    id: 'trap-aspiration',
    domain: 'phonetics',
    titleVi: 'Đối lập Bật hơi (b/p · d/t · g/k)',
    wrongShort: 'Đọc *gēge thành âm xát "gơ gơ" kiểu Việt',
    correctZh: '爸爸怕哥哥渴',
    correctPinyin: 'bàba /p/ · pà /pʰ/ · gēge /k/ · kě /kʰ/',
    meaningVi: 'Bố sợ anh trai khát',
    detailVi:
      'b, d, g là âm vô thanh không bật hơi (/p, t, k/); p, t, k bật luồng hơi mạnh ra ngoài (/pʰ, tʰ, kʰ/).',
    targetSection: 'phonetics',
    targetPayload: { phoneticsTab: 'phonemes' },
    ctaLabel: 'Luyện Cặp Tối Thiểu',
  },
  {
    id: 'trap-sibilants-u',
    domain: 'phonetics',
    titleVi: '3 dãy âm xuýt & nguyên âm tròn môi ü /y/',
    wrongShort: 'Đọc *qù 去 thành "chuy", *shì 是 thành "sị"',
    correctZh: '我去绿茶馆认识四位老师',
    correctPinyin: 'qù /tɕʰy/ · lǜ /ly/ · shì /ʂʐ̩/ · sì /sz̩/',
    meaningVi: 'Tôi đến trà quán xanh gặp bốn thầy cô',
    detailVi:
      'Đặt lưỡi âm i /i/ rồi chu tròn môi khóa cứng để ra ü /y/. Âm -i trong zi/zhi là độ ngân của phụ âm, không đọc /i/.',
    targetSection: 'phonetics',
    targetPayload: { phoneticsTab: 'phonemes' },
    ctaLabel: 'Giải phẫu Phụ âm',
  },

  /* --- Cú pháp --- */
  {
    id: 'trap-time-place',
    domain: 'syntax',
    titleVi: 'Thời gian + Địa điểm đứng TRƯỚC Động từ',
    wrongShort: '*我喝茶在北京昨天',
    correctZh: '我昨天在北京喝了茶。',
    correctPinyin: 'Wǒ zuótiān zài Běijīng hē le chá.',
    meaningVi: 'Hôm qua tôi uống trà ở Bắc Kinh.',
    detailVi:
      'Tiếng Trung luôn đi từ khung cảnh rộng đến hành động: Chủ ngữ + Thời gian + 在 Địa điểm + Động từ.',
    targetSection: 'lab',
    targetPayload: { workshopTab: 'syntax' },
    ctaLabel: 'Vào Xưởng Ghép Câu',
  },
  {
    id: 'trap-modifier-head',
    domain: 'syntax',
    titleVi: 'Định ngữ đứng TRƯỚC trung tâm (的)',
    wrongShort: '*茶最好喝在成都',
    correctZh: '成都最好喝的茉莉花茶',
    correctPinyin: 'Chéngdū zuì hǎohē de mòlìhuāchá',
    meaningVi: 'Trà hoa nhài ngon nhất ở Thành Đô',
    detailVi:
      'Ngược với tiếng Việt: đặt danh từ lõi (茶) ở cuối cùng và đẩy toàn bộ phần miêu tả lên trước 的.',
    targetSection: 'roadmap',
    targetPayload: { grammarId: 'gram-de-modifier' },
    ctaLabel: 'Xem Công Thức SYN-02',
  },
  {
    id: 'trap-comparison-bi',
    domain: 'syntax',
    titleVi: 'Câu so sánh chữ 比 đặt Tính từ ở cuối',
    wrongShort: '*这个菜辣比那个菜 / *比我很高',
    correctZh: '这个菜比那个菜辣一点儿。',
    correctPinyin: 'Zhège cài bǐ nàge cài là yìdiǎnr.',
    meaningVi: 'Món này cay hơn món kia một chút.',
    detailVi:
      'Công thức bắt buộc: A + 比 + B + Tính từ (+ mức độ ở sau). Tuyệt đối không dùng 很 trước tính từ.',
    targetSection: 'cinema',
    targetPayload: { cinemaMode: 'scenes', sceneId: 'scene-night-market' },
    ctaLabel: 'Thực chiến Chợ Đêm',
  },
  {
    id: 'trap-le-guo-ba',
    domain: 'syntax',
    titleVi: 'Thể hoàn thành 了 · Kinh nghiệm 过 · Chữ 把',
    wrongShort: '*我写了方案合作，你看看吧。',
    correctZh: '我已经把合作方案整理好了。',
    correctPinyin: 'Wǒ yǐjīng bǎ hézuò fāng’àn zhěnglǐ hǎo le.',
    meaningVi: 'Tôi đã sắp xếp xong phương án hợp tác rồi.',
    detailVi:
      '了 chỉ hoàn thành/đổi trạng thái, 过 chỉ trải nghiệm từng có, còn 把 đưa tân ngữ xác định lên trước động từ có kết quả.',
    targetSection: 'cinema',
    targetPayload: { cinemaMode: 'scenes', sceneId: 'scene-shanghai-studio' },
    ctaLabel: 'Vào Màn Thượng Hải',
  },

  /* --- Ngữ dụng & Hán-Việt --- */
  {
    id: 'trap-false-friends',
    domain: 'pragmatics',
    titleVi: '“Bạn giả” Hán–Việt (便宜 · 辛苦 · 打包)',
    wrongShort: 'Hiểu nhầm *便宜 = "tiện nghi", *打包 = "đánh bao"',
    correctZh: '这把扇子挺便宜，麻烦帮我打包吧！',
    correctPinyin: 'Zhè bǎ shànzi tǐng piányi, máfan bāng wǒ dǎbāo ba!',
    meaningVi: 'Cây quạt này khá rẻ, gói giúp tôi mang về nhé!',
    detailVi:
      '便宜 nghĩa hiện đại là "rẻ", 辛苦 dùng để cảm ơn ai đó đã vất vả, 打包 là gói đồ ăn mang về.',
    targetSection: 'lab',
    targetPayload: { workshopTab: 'srs' },
    ctaLabel: 'Mở Thẻ Chiết Tự',
  },
  {
    id: 'trap-modesty-mianzi',
    domain: 'pragmatics',
    titleVi: 'Kính ngữ 您 & văn hóa khiêm tốn (谦虚)',
    wrongShort: '*你好！谢谢，我觉得我说得很好。',
    correctZh: '王大爷您好！哪里哪里，还差得远呢！',
    correctPinyin: 'Wáng dàye nín hǎo! Nǎli nǎli, hái chà de yuǎn ne!',
    meaningVi: 'Cháu chào chú Vương ạ! Đâu có, cháu còn kém xa lắm!',
    detailVi:
      'Dùng 您 với người lớn tuổi/đối tác và đáp lời khen bằng 哪里哪里 để tạo thiện cảm tự nhiên.',
    targetSection: 'cinema',
    targetPayload: { cinemaMode: 'scenes', sceneId: 'scene-beijing-hutong' },
    ctaLabel: 'Nhập vai Bắc Kinh',
  },
  {
    id: 'trap-modal-particles',
    domain: 'pragmatics',
    titleVi: 'Tiểu từ ngữ khí (吧 · 呢 · 嘛) làm mềm câu',
    wrongShort: '*一百二十块卖给我。(nghe khô cứng)',
    correctZh: '一百二怎么样？就当交个朋友嘛！',
    correctPinyin: 'Yìbǎi èr zěnmeyàng? Jiù dàng jiāo ge péngyou ma!',
    meaningVi: '120 tệ thì sao ạ? Coi như kết bạn mà!',
    detailVi:
      'Thêm 吧 (gợi ý nhẹ), 呢 (hỏi tiếp/nhấn nhẹ), 嘛 (dịu giọng) ở thanh nhẹ cuối câu giúp lời nói giàu thiện cảm.',
    targetSection: 'phrases',
    ctaLabel: 'Luyện Câu Cửa Miệng',
  },
  {
    id: 'trap-soft-disagreement',
    domain: 'pragmatics',
    titleVi: 'Phản biện mềm giữ thể diện công sở (面子)',
    wrongShort: '*我觉得时间不紧张，一定没问题。',
    correctZh: '您说得很有道理，不过分成两阶段能控制风险。',
    correctPinyin: 'Nín shuō de hěn yǒu dàolǐ, búguò fēnchéng liǎng jiēduàn...',
    meaningVi: 'Chị nói rất có lý, nhưng chia hai giai đoạn sẽ kiểm soát được rủi ro.',
    detailVi:
      'Thừa nhận góc nhìn đối tác trước (您说得很有道理) rồi mới chuyển ý bằng 不过 / 但是 thay vì bác bỏ thẳng.',
    targetSection: 'cinema',
    targetPayload: { cinemaMode: 'scenes', sceneId: 'scene-shanghai-studio' },
    ctaLabel: 'Luyện Công Sở B2',
  },
];

const DAILY_RHYTHM = [
  {
    minutes: '4 phút',
    titleVi: 'Hiệu chuẩn Thanh điệu',
    hintVi: 'Nghe F0 & 5 câu biến điệu',
    section: 'phonetics' as AppSection,
    payload: { phoneticsTab: 'tones' as const },
  },
  {
    minutes: '6 phút',
    titleVi: 'Câu Giao Tiếp Cửa Miệng',
    hintVi: 'Nghe – nhại & Flash Drill',
    section: 'phrases' as AppSection,
    payload: undefined,
  },
  {
    minutes: '6 phút',
    titleVi: 'Thấm Phim & Nhạc Hoa',
    hintVi: 'Điền từ Cloze & Shadowing',
    section: 'cinema' as AppSection,
    payload: { cinemaMode: 'movies' as const },
  },
  {
    minutes: '4 phút',
    titleVi: 'Cú Pháp & Thẻ SM-2',
    hintVi: '2 câu ghép & ôn thẻ đến hạn',
    section: 'lab' as AppSection,
    payload: { workshopTab: 'srs' as const },
  },
];

function renderPillarIcon(iconKey: MethodologyPillar['iconKey']) {
  switch (iconKey) {
    case 'waveform':
      return <AudioLines className="h-4 w-4" />;
    case 'film':
      return <Film className="h-4 w-4" />;
    case 'message':
      return <MessageSquareQuote className="h-4 w-4" />;
    case 'layers':
      return <Layers className="h-4 w-4" />;
  }
}

function getPillarTarget(iconKey: MethodologyPillar['iconKey']): {
  section: AppSection;
  payload?: NavigationPayload;
} {
  switch (iconKey) {
    case 'waveform':
      return { section: 'phonetics', payload: { phoneticsTab: 'tones' } };
    case 'film':
      return { section: 'cinema', payload: { cinemaMode: 'movies' } };
    case 'message':
      return { section: 'phrases' };
    case 'layers':
      return { section: 'lab', payload: { workshopTab: 'syntax' } };
  }
}

export const AcademicFrameworkView: React.FC<AcademicFrameworkViewProps> = ({ onNavigate }) => {
  const [expandedPillarId, setExpandedPillarId] = useState<string | null>(null);
  const [activeDomain, setActiveDomain] = useState<ContrastDomain>('phonetics');
  const [expandedTrapId, setExpandedTrapId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const visibleTraps = CONTRAST_ITEMS.filter((item) => item.domain === activeDomain);

  const handleSpeak = (id: string, textZh: string) => {
    setSpeakingId(id);
    speakMandarin(textZh, {
      rate: 0.88,
      onEnd: () => setSpeakingId((cur) => (cur === id ? null : cur)),
    });
  };

  return (
    <section
      id="academic-framework"
      className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24"
    >
      {/* Clean Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-vermilion-400">
            Phương Pháp Học · 学术方法论
          </p>
          <h2 className="mt-2 font-display text-2xl font-semibold text-paper-100 sm:text-3xl">
            4 Trụ Cột Thụ Đắc <span className="text-gradient-gold">Tiếng Trung Cho Người Việt</span>
          </h2>
        </div>
        <p className="max-w-sm text-xs leading-relaxed text-paper-400">
          Cô đọng lý thuyết SLA &amp; Hán ngữ đối chiếu thành trải nghiệm trực quan — chạm từng mục để xem phân tích sâu.
        </p>
      </div>

      {/* 4 Compact Warm Rice-Paper Pillars (Progressive Disclosure) */}
      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {METHODOLOGY_PILLARS.map((pillar) => {
          const isOpen = expandedPillarId === pillar.id;
          const target = getPillarTarget(pillar.iconKey);
          return (
            <article
              key={pillar.id}
              className="surface-rice-paper flex flex-col justify-between rounded-2xl p-5 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div>
                <div className="flex items-center justify-between text-[#8A2924]">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold">
                    {renderPillarIcon(pillar.iconKey)}
                    <span>{pillar.indexLabel}</span>
                  </span>
                  <span className="font-hanzi text-sm font-semibold opacity-80">{pillar.titleZh}</span>
                </div>

                <h3 className="mt-3 font-display text-lg font-bold leading-snug text-[#161920]">
                  {pillar.titleVi}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#4A443C]">{pillar.subtitleVi}</p>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-3 space-y-2 border-t border-[#C8B291]/50 pt-3 text-xs leading-relaxed text-[#2C2925]">
                        <p>{pillar.descriptionVi}</p>
                        <p className="font-medium text-[#8A2924]">{pillar.keyMechanism}</p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#C8B291]/45 pt-3">
                <button
                  type="button"
                  onClick={() => setExpandedPillarId(isOpen ? null : pillar.id)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5A5349] transition-colors hover:text-[#161920]"
                  aria-expanded={isOpen}
                >
                  <span>{isOpen ? 'Thu gọn' : 'Xem phân tích'}</span>
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate(target.section, target.payload)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#8A2924] transition-colors hover:text-[#161920]"
                >
                  <span>Thực hành</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <InkWashDivider
        labelZh="越汉对比速查"
        labelVi="Sổ Tay Đối Chiếu Việt–Trung"
        className="my-14"
      />

      {/* Scannable Contrastive Cheat-Sheet */}
      <div className="surface-lacquer rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display text-xl font-semibold text-paper-100 sm:text-2xl">
              Tránh 12 Bẫy Phản Xạ Tiếng Việt
            </h3>
            <p className="mt-1 text-xs text-paper-400">
              Nhìn nhanh sai ↔ đúng và nghe mẫu; mở rộng khi cần giải thích học thuật.
            </p>
          </div>

          <div className="flex gap-1.5 rounded-xl border border-paper-200/10 bg-ink-950/75 p-1">
            {(
              [
                { id: 'phonetics', label: 'Ngữ âm' },
                { id: 'syntax', label: 'Cú pháp' },
                { id: 'pragmatics', label: 'Ngữ dụng' },
              ] as const
            ).map((tab) => {
              const active = activeDomain === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveDomain(tab.id);
                    setExpandedTrapId(null);
                  }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-vermilion-500 text-paper-50 shadow-vermilion'
                      : 'text-paper-300 hover:bg-ink-800 hover:text-paper-100'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeDomain}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
            className="mt-6 grid grid-cols-1 gap-3.5 md:grid-cols-2"
          >
            {visibleTraps.map((item) => {
              const isOpen = expandedTrapId === item.id;
              const isSpeaking = speakingId === item.id;

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-paper-200/10 bg-ink-950/70 p-4 transition-colors hover:border-paper-200/20"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <h4 className="text-sm font-semibold text-paper-100">{item.titleVi}</h4>
                      <button
                        type="button"
                        onClick={() => handleSpeak(item.id, item.correctZh)}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          isSpeaking
                            ? 'border-lantern-400 bg-lantern-400 text-ink-950'
                            : 'border-jade-400/35 bg-jade-900/20 text-jade-300 hover:border-jade-300'
                        }`}
                      >
                        <Volume2 className={`h-3.5 w-3.5 ${isSpeaking ? 'animate-pulse' : ''}`} />
                        <span>Nghe</span>
                      </button>
                    </div>

                    {/* Crisp 2-line Diff: Wrong vs Right */}
                    <div className="mt-3 space-y-2 text-xs">
                      <p className="rounded-lg bg-vermilion-900/20 px-3 py-2 font-mono text-[11px] text-vermilion-300/95">
                        <span className="mr-1.5 font-bold text-vermilion-400">✗</span>
                        {item.wrongShort}
                      </p>
                      <div className="rounded-lg bg-jade-900/20 px-3 py-2">
                        <p className="font-hanzi text-base font-medium text-paper-100">
                          <span className="mr-1.5 font-sans text-xs font-bold text-jade-300">✓</span>
                          {item.correctZh}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-lantern-300/90">
                          {item.correctPinyin}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Collapsible Explanation + Lab CTA */}
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-paper-200/8 pt-2.5">
                    <button
                      type="button"
                      onClick={() => setExpandedTrapId(isOpen ? null : item.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-paper-400 transition-colors hover:text-paper-100"
                      aria-expanded={isOpen}
                    >
                      <span>{isOpen ? 'Ẩn giải thích' : 'Giải thích'}</span>
                      <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavigate(item.targetSection, item.targetPayload)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-lantern-300 hover:text-lantern-200"
                    >
                      <span>{item.ctaLabel}</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <p className="mt-2.5 rounded-lg bg-ink-900/80 px-3 py-2.5 text-xs leading-relaxed text-paper-300">
                          <span className="italic text-paper-400">“{item.meaningVi}” — </span>
                          {item.detailVi}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Compact 20-Minute Daily Study Rhythm */}
      <div className="mt-14">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-jade-300" />
            <h3 className="font-display text-lg font-semibold text-paper-100 sm:text-xl">
              Nhịp tự học 20 phút / ngày
            </h3>
          </div>
          <span className="hidden font-mono text-xs text-paper-400 sm:inline">每日二十分钟</span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {DAILY_RHYTHM.map((step, idx) => (
            <button
              key={step.titleVi}
              type="button"
              onClick={() => onNavigate(step.section, step.payload)}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-paper-200/10 bg-ink-900/75 px-4 py-3.5 text-left transition-all hover:border-lantern-400/40 hover:bg-ink-850"
            >
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-lantern-300">
                  0{idx + 1} · {step.minutes}
                </p>
                <p className="mt-1 text-sm font-semibold text-paper-100 group-hover:text-lantern-300 transition-colors">
                  {step.titleVi}
                </p>
                <p className="mt-0.5 text-xs text-paper-400">{step.hintVi}</p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-paper-500 transition-transform group-hover:translate-x-1 group-hover:text-lantern-300" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};

export default AcademicFrameworkView;
