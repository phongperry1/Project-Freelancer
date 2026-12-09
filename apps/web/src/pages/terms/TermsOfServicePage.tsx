import React from 'react';
import {
  BookOpen,
  Bot,
  FileCheck2,
  KeyRound,
  MessageCircleQuestion,
  MessageSquare,
  Scale,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  LegalDocumentLayout,
  type LegalDocumentSection,
  type LegalHeroStat,
  type LegalHighlight,
} from '../../components/common/LegalDocumentLayout';
import { SITE_BRAND_NAME } from '../../data/seo.data';

const HERO_STATS: readonly LegalHeroStat[] = [
  {
    tone: 'blue',
    num: 'Giao kết số',
    lbl: 'Tuân thủ Luật Giao dịch điện tử 2023',
    Icon: FileCheck2,
  },
  {
    tone: 'emerald',
    num: 'Key 1 lần',
    lbl: 'Kích hoạt minh bạch, gắn tài khoản cá nhân',
    Icon: KeyRound,
  },
  {
    tone: 'amber',
    num: 'Chuẩn cộng đồng',
    lbl: 'Kiểm duyệt văn minh theo NĐ 147/2024',
    Icon: MessageSquare,
  },
  {
    tone: 'purple',
    num: 'Minh bạch AI',
    lbl: 'Gia sư AI hỗ trợ tham khảo học thuật',
    Icon: Bot,
  },
];

const QUICK_HIGHLIGHTS: readonly LegalHighlight[] = [
  {
    id: 'hl-contract',
    tone: 'blue',
    title: 'Điều khoản minh bạch, rõ ràng',
    desc: 'Quy định cụ thể quyền lợi, trách nhiệm của học viên và chủ quản nền tảng khi sử dụng dịch vụ học trực tuyến.',
    Icon: Scale,
  },
  {
    id: 'hl-ip',
    tone: 'emerald',
    title: 'Tôn trọng bản quyền học liệu',
    desc: 'Video bài giảng, PDF, Flashcards và đề thi thuộc quyền sở hữu của TKU nhằm phục vụ việc tự học cá nhân.',
    Icon: ShieldCheck,
  },
  {
    id: 'hl-community',
    tone: 'amber',
    title: 'Môi trường học tập văn minh',
    desc: 'Khu vực Hỏi đáp tuân thủ quy tắc chuẩn mực, nghiêm cấm spam, thông tin sai lệch hoặc hành vi gian lận thi cử.',
    Icon: UserCheck,
  },
];

const TERMS_SECTIONS: readonly LegalDocumentSection[] = [
  {
    id: 'pham-vi-giao-ket',
    step: 'Điều 01',
    title: 'Phạm vi áp dụng & Giao kết điện tử',
    summary:
      'Điều khoản sử dụng này điều chỉnh toàn bộ việc truy cập, đăng ký tài khoản, kích hoạt khóa học và sử dụng phần mềm học tập trực tuyến (SaaS/LMS) trên TKU Chemistry Center theo Luật Giao dịch điện tử số 20/2023/QH15.',
    Icon: FileCheck2,
    points: [
      'Việc học viên chủ động tick xác nhận đồng ý khi đăng ký tài khoản hoặc kích hoạt khóa học có giá trị tương đương hợp đồng/thỏa thuận điện tử.',
      'Nền tảng phục vụ học tập Hóa học THPT (lớp 10, 11, 12, ôn thi Tốt nghiệp THPT & ĐGNL); học viên dưới 16 tuổi cần có sự đồng ý và giám sát của cha mẹ hoặc người giám hộ hợp pháp.',
      'Các cập nhật về điều khoản sẽ được công bố công khai kèm năm/thời điểm hiệu lực tại trang này.',
    ],
  },
  {
    id: 'tai-khoan-bao-mat',
    step: 'Điều 02',
    title: 'Tài khoản cá nhân & Quy định thiết bị',
    summary:
      'Mỗi tài khoản trên TKU Chemistry Center cấp quyền sử dụng riêng cho một cá nhân học viên nhằm đảm bảo lưu chính xác tiến độ học tập, điểm thi và điều kiện cấp chứng chỉ.',
    Icon: UserCheck,
    points: [
      'Người dùng cam kết cung cấp họ tên, email chính xác và tự chịu trách nhiệm bảo mật mật khẩu, mã OTP email cũng như phiên đăng nhập trên thiết bị cá nhân.',
      'Nghiêm cấm hành vi chia sẻ tài khoản cho nhiều người dùng chung, cho thuê, mua bán lại tài khoản hoặc sử dụng công cụ tự động can thiệp trái phép vào trình phát video/phòng thi.',
      'Hệ thống có quyền yêu cầu xác thực OTP thiết bị mới hoặc ngắt phiên thiết bị cũ nếu phát hiện dấu hiệu đăng nhập bất thường.',
    ],
  },
  {
    id: 'kich-hoat-khoa-hoc',
    step: 'Điều 03',
    title: 'Kích hoạt khóa học & Phân định mô hình dịch vụ',
    summary:
      'Hiện tại các khóa học trên TKU được mở quyền truy cập qua mã bản quyền (Activation Key); nền tảng không vận hành sàn giao dịch TMĐT cho bên thứ ba đăng bán hàng hóa.',
    Icon: KeyRound,
    points: [
      'Mỗi mã Key chỉ có giá trị sử dụng một (01) lần duy nhất trong thời hạn hiệu lực ghi nhận trên hệ thống và được gắn cố định vào tài khoản đã kích hoạt.',
      'Trước khi kích hoạt, học viên được khuyến khích xem trước đề cương chi tiết và học thử các bài giảng mở đầu miễn phí công khai trên trang khóa học.',
      'Trường hợp mã Key gặp lỗi kỹ thuật từ hệ thống hoặc kích hoạt nhầm trước khi sử dụng bài học, học viên liên hệ Hotline/Zalo hoặc Trung tâm Hỗ trợ trong vòng 07 ngày để được kiểm tra và xử lý; nếu sau này triển khai đặt mua và thanh toán trực tuyến tự động trên web, hệ thống sẽ thực hiện thông báo Bộ Công Thương và hóa đơn điện tử theo quy định.',
    ],
  },
  {
    id: 'ban-quyen-hoc-lieu',
    step: 'Điều 04',
    title: 'Sở hữu trí tuệ & Quyền dữ liệu người dùng (SaaS)',
    summary:
      'Mã nguồn, giao diện và học liệu được bảo hộ theo Luật Sở hữu trí tuệ Việt Nam, đồng thời học viên luôn giữ quyền đối với dữ liệu học tập cá nhân do mình tạo ra.',
    Icon: BookOpen,
    points: [
      'Bản quyền nền tảng & học liệu: Toàn bộ mã nguồn phần mềm, giao diện, cơ sở dữ liệu, video bài giảng, tài liệu PDF, bộ Flashcards và ngân hàng câu hỏi thuộc quyền sở hữu của TKU Chemistry Center và đội ngũ Giảng viên; nghiêm cấm sao chép, quay màn hình, tải lậu hoặc khai thác thương mại trái phép.',
      'Quyền sở hữu dữ liệu cá nhân của người dùng: Học viên giữ quyền sở hữu đối với ghi chú bài học, danh sách đánh dấu, lịch sử làm bài và có thể tải xuống bản sao dữ liệu học tập (.json) tại mục Bảo mật & Quyền dữ liệu trước khi ngừng sử dụng tài khoản.',
      'Chứng chỉ hoàn thành khóa học (mã TKU-CERT & QR xác thực) chỉ có giá trị khi học viên hoàn thành trung thực đủ lộ trình bài học và bài kiểm tra theo quy định.',
    ],
  },
  {
    id: 'noi-dung-cong-dong',
    step: 'Điều 05',
    title: 'Quy tắc Hỏi đáp & Kiểm duyệt nội dung (Nghị định 147/2024/NĐ-CP)',
    summary:
      'Khu vực Hỏi đáp, bình luận bài học và đánh giá khóa học được thiết lập để trao đổi kiến thức Hóa học lành mạnh, tuân thủ quy định quản lý thông tin trên mạng tại Việt Nam.',
    Icon: MessageSquare,
    points: [
      'Nghiêm cấm đăng tải nội dung vi phạm pháp luật, thông tin sai sự thật, ngôn từ xúc phạm danh dự người khác, quảng cáo rác (spam) hoặc chèn mã độc/liên kết lừa đảo.',
      'Nền tảng có quyền ẩn, gỡ bỏ bình luận/câu hỏi vi phạm và tạm khóa hoặc chấm dứt tài khoản tái phạm nghiêm trọng theo yêu cầu quản trị hoặc cơ quan chức năng có thẩm quyền.',
      'Học viên phát hiện nội dung không phù hợp có thể báo ngay cho đội ngũ quản trị qua Trung tâm Hỗ trợ hoặc Hotline để xử lý kịp thời.',
    ],
  },
  {
    id: 'minh-bach-gia-su-ai',
    step: 'Điều 06',
    title: 'Minh bạch công cụ AI (Luật 71/2025/QH15 & NĐ 356/2025/NĐ-CP)',
    summary:
      'TKU Chemistry Center tích hợp Trợ lý Gia sư AI theo bài học và công cụ Phân tích điểm yếu học tập tự động (AI Coach) nhằm hỗ trợ ôn luyện cá nhân hóa.',
    Icon: Bot,
    points: [
      'Mọi phản hồi từ Gia sư AI và gợi ý ôn tập từ AI Coach đều được xử lý tự động dựa trên ngữ cảnh bài học hoặc thống kê câu làm sai, chỉ mang tính tham khảo học thuật và không thay thế đánh giá chính thức của giảng viên.',
      'Câu trả lời của AI vẫn có thể tồn tại sai sót ngoài ý muốn; học viên cần đối chiếu với video bài giảng và sách giáo khoa, đồng thời có thể xóa từng phiên hoặc xóa toàn bộ lịch sử AI trong phần Bảo mật tài khoản bất kỳ lúc nào.',
      'Không sử dụng công cụ AI để gian lận trong các bài kiểm tra đánh giá năng lực hoặc gửi thông tin cá nhân nhạy cảm (mật khẩu, số định danh, thông tin ngân hàng) vào khung chat.',
    ],
  },
  {
    id: 'khieu-nai-va-lien-he',
    step: 'Điều 07',
    title: 'Cam kết vận hành (SLA), Giới hạn trách nhiệm & Khiếu nại',
    summary:
      'Chúng tôi cam kết duy trì dịch vụ học trực tuyến ổn định, bảo mật cao và tiếp nhận xử lý sự cố minh bạch nhằm bảo vệ quyền lợi chính đáng của học viên.',
    Icon: ShieldAlert,
    points: [
      'Chất lượng dịch vụ & hỗ trợ sự cố (SLA): Bộ phận hỗ trợ tiếp nhận yêu cầu từ 08:00 – 22:00 hàng ngày (Thứ 2 – Chủ nhật) qua Hotline/Zalo và Trung tâm Hỗ trợ; các đợt bảo trì nâng cấp lớn (nếu có) sẽ được thông báo trước trên hệ thống và phòng thi luôn tự động lưu nháp định kỳ chống mất bài làm.',
      'Giới hạn trách nhiệm: Hệ thống không chịu trách nhiệm đối với gián đoạn đường truyền Internet phía thiết bị người dùng hoặc sự cố bất khả kháng từ nhà cung cấp hạ tầng bên thứ ba.',
      'Mọi khiếu nại về quyền lợi khóa học, bản quyền, nội dung bình luận hoặc bảo mật dữ liệu xin gửi qua Trung tâm Hỗ trợ hoặc Hotline/Zalo chính thức để được giải quyết theo pháp luật Việt Nam.',
    ],
  },
];

export const TermsOfServicePage: React.FC = () => (
  <LegalDocumentLayout
    breadcrumbLabel="Điều khoản sử dụng"
    heroTag="ĐIỀU KHOẢN SỬ DỤNG DỊCH VỤ"
    heroTagIcon={<Scale size={14} />}
    heroSubtag="Minh bạch • Chuẩn pháp lý Việt Nam"
    heroTitle={`Điều khoản Sử dụng Nền tảng ${SITE_BRAND_NAME}`}
    heroDescription="Quy định về quyền và nghĩa vụ của học viên, bản quyền học liệu, kích hoạt khóa học bằng mã Key, quy tắc cộng đồng Hỏi đáp và minh bạch công cụ Gia sư AI khi học tập trên hệ thống."
    heroStats={HERO_STATS}
    highlightsAriaLabel="Tóm tắt điều khoản sử dụng"
    highlights={QUICK_HIGHLIGHTS}
    layoutAriaLabel="Nội dung điều khoản sử dụng"
    tocTitle="Mục lục điều khoản"
    tocAriaLabel="Điều hướng mục lục điều khoản"
    sections={TERMS_SECTIONS}
    sideNote={{
      title: 'Bảo vệ dữ liệu cá nhân',
      description:
        'Xem thêm cam kết về thu thập, lưu trữ, quyền rút lại đồng ý và bảo vệ thông tin học viên.',
      linkTo: '/privacy',
      linkLabel: 'Đọc Chính sách bảo mật',
      icon: <ShieldCheck size={16} />,
    }}
    metaAppliesTo="Học viên, Phụ huynh & Giảng viên TKU E-Learning"
    metaDateLabel="Hiệu lực & Cập nhật"
    metaDateValue="2026"
    cta={{
      ariaLabel: 'Hỗ trợ và giải đáp điều khoản',
      tagLabel: 'Minh bạch cùng TKU',
      tagIcon: <Scale size={14} />,
      title: 'Cần giải đáp thêm về điều khoản hoặc quyền lợi khóa học?',
      description: `Đội ngũ ${SITE_BRAND_NAME} luôn sẵn sàng tiếp nhận góp ý, hỗ trợ kích hoạt khóa học và xử lý phản ánh về nội dung cộng đồng nhanh chóng, đúng quy định.`,
      bullets: [
        'Quy trình kích hoạt mã Key, lưu tiến độ và cấp chứng chỉ QR minh bạch.',
        'Tiếp nhận báo cáo nội dung vi phạm hoặc khiếu nại qua kênh chính thức.',
        'Tuân thủ các quy định về giao dịch điện tử và bảo vệ dữ liệu cá nhân.',
      ],
      actionBox: {
        icon: <MessageCircleQuestion size={19} />,
        eyebrow: 'Tiếp nhận hỗ trợ & khiếu nại',
        title: `Liên hệ đội ngũ ${SITE_BRAND_NAME}`,
        description:
          'Truy cập Trung tâm Hỗ trợ để xem hướng dẫn chi tiết hoặc liên hệ trực tiếp bộ phận chăm sóc học viên.',
        primaryTo: '/support',
        primaryLabel: 'Đến Trung tâm Hỗ trợ',
        primaryIcon: <MessageCircleQuestion size={16} />,
        secondaryTo: '/privacy',
        secondaryLabel: 'Chính sách bảo mật',
        secondaryIcon: <ShieldCheck size={15} />,
      },
    }}
  />
);

export default TermsOfServicePage;
