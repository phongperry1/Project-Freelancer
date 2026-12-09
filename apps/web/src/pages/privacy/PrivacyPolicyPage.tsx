import React from 'react';
import {
  BookOpen,
  BookOpenCheck,
  Database,
  EyeOff,
  FileLock2,
  KeyRound,
  Lock,
  MailCheck,
  MessageCircleQuestion,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserCog,
} from 'lucide-react';
import {
  LegalDocumentLayout,
  type LegalDocumentSection,
  type LegalHeroStat,
  type LegalHighlight,
} from '../../components/common/LegalDocumentLayout';
import { useAuth } from '../../context/useAuth';
import { SITE_BRAND_NAME } from '../../data/seo.data';

const HERO_STATS: readonly LegalHeroStat[] = [
  {
    tone: 'blue',
    num: 'HTTPS / TLS',
    lbl: 'Mã hóa đường truyền & phiên đăng nhập',
    Icon: Lock,
  },
  {
    tone: 'emerald',
    num: 'OTP 2 lớp',
    lbl: 'Xác thực thiết bị mới bảo vệ tài khoản',
    Icon: KeyRound,
  },
  {
    tone: 'amber',
    num: 'Không quảng cáo',
    lbl: 'Không bán dữ liệu học viên cho bên thứ 3',
    Icon: EyeOff,
  },
  {
    tone: 'purple',
    num: 'Toàn quyền',
    lbl: 'Chủ động cập nhật hồ sơ & bảo mật',
    Icon: UserCheck,
  },
];

const QUICK_HIGHLIGHTS: readonly LegalHighlight[] = [
  {
    id: 'hl-study',
    tone: 'blue',
    title: 'Dữ liệu chỉ phục vụ việc học',
    desc: 'Lưu tiến độ video, ghi chú, flashcards và kết quả bài kiểm tra để cá nhân hóa lộ trình.',
    Icon: BookOpenCheck,
  },
  {
    id: 'hl-security',
    tone: 'emerald',
    title: 'Bảo vệ tài khoản trước đăng nhập lạ',
    desc: 'Phát hiện thiết bị mới qua mã OTP email và duy trì phiên đăng nhập an toàn cho từng học viên.',
    Icon: ShieldCheck,
  },
  {
    id: 'hl-transparent',
    tone: 'amber',
    title: 'Email & thông báo minh bạch',
    desc: 'Chỉ gửi mã xác thực, cập nhật bài giảng và phản hồi học tập — không gửi thư rác thương mại.',
    Icon: MailCheck,
  },
];

const POLICY_SECTIONS: readonly LegalDocumentSection[] = [
  {
    id: 'thu-thap-thong-tin',
    step: 'Điều 01',
    title: 'Thông tin chúng tôi thu thập',
    summary:
      'TKU E-Learning chỉ thu thập những thông tin cần thiết để tạo tài khoản học tập, đồng bộ tiến độ và hỗ trợ giải đáp kịp thời cho học viên và giảng viên.',
    Icon: Database,
    points: [
      'Thông tin tài khoản cơ bản: Họ tên hiển thị, địa chỉ email, vai trò học tập (Học viên / Giảng viên) và ảnh đại diện (nếu bạn tự tải lên hoặc dùng Google).',
      'Dữ liệu hoạt động học tập: Danh sách khóa học đã kích hoạt, tiến độ hoàn thành bài giảng, ghi chú cá nhân theo mốc thời gian, thẻ Flashcards, bài nộp và điểm kiểm tra.',
      'Thông tin tương tác & bảo mật phiên: Câu hỏi trao đổi tại mục Hỏi đáp, câu hỏi gửi cho Gia sư AI và thông tin thiết bị/trình duyệt cơ bản nhằm phát hiện đăng nhập bất thường.',
    ],
  },
  {
    id: 'muc-dich-su-dung',
    step: 'Điều 02',
    title: 'Mục đích sử dụng dữ liệu học tập',
    summary:
      'Mọi thông tin được xử lý tập trung cho trải nghiệm học tập Hóa học liền mạch, chính xác và cá nhân hóa theo năng lực từng học viên.',
    Icon: Sparkles,
    points: [
      'Đồng bộ tiến độ bài học, chuỗi ngày học tập (Streak), mục tiêu tuần và kho câu làm sai trên mọi thiết bị của bạn.',
      'Chấm điểm bài kiểm tra tự động, lưu nháp bài làm tránh mất dữ liệu khi mất mạng và gợi ý nội dung cần ôn lại.',
      'Gửi thông báo học tập quan trọng như phản hồi từ giảng viên, bài tập được giao mới hoặc cấp chứng chỉ hoàn thành khóa học.',
    ],
  },
  {
    id: 'xac-thuc-va-google',
    step: 'Điều 03',
    title: 'Đăng nhập Google & Xác thực thiết bị mới',
    summary:
      'Nền tảng áp dụng các lớp xác thực hiện đại để bảo vệ tài khoản khóa học của bạn khỏi việc chia sẻ trái phép hoặc truy cập không mong muốn.',
    Icon: KeyRound,
    points: [
      'Khi đăng nhập bằng Google, hệ thống chỉ tiếp nhận thông tin định danh cơ bản (email, họ tên, ảnh đại diện) và không truy cập Gmail, Drive hay dữ liệu riêng tư khác của bạn.',
      'Khi phát hiện trình duyệt hoặc thiết bị mới, hệ thống gửi mã OTP 6 số có hiệu lực 5 phút về email đã đăng ký để xác minh chính chủ.',
      'Mỗi tài khoản duy trì cơ chế kiểm soát phiên đăng nhập đồng thời để bảo vệ quyền lợi học tập cá nhân và tính toàn vẹn của bài kiểm tra trực tuyến.',
    ],
  },
  {
    id: 'ban-quyen-hoc-lieu',
    step: 'Điều 04',
    title: 'Bảo mật học liệu & Bản quyền khóa học',
    summary:
      'Các video bài giảng, tài liệu PDF, ngân hàng đề thi và mã kích hoạt khóa học (Activation Key) trên TKU Chemistry Center là tài sản trí tuệ phục vụ mục đích tự học cá nhân.',
    Icon: FileLock2,
    points: [
      'Học viên được phép tải tài liệu học tập đi kèm bài giảng để ôn luyện cá nhân nhưng không được phát tán, sao chép hoặc sử dụng vào mục đích thương mại.',
      'Mã kích hoạt khóa học gắn liền với tài khoản đã kích hoạt; học viên có trách nhiệm giữ bí mật thông tin đăng nhập và không chia sẻ tài khoản cho nhiều người dùng chung.',
    ],
  },
  {
    id: 'luu-tru-bao-mat',
    step: 'Điều 05',
    title: 'Lưu trữ, Cookie phiên & An toàn kỹ thuật',
    summary:
      'Chúng tôi áp dụng các chuẩn bảo mật web phổ biến và tuân thủ Luật An ninh mạng, Nghị định 53/2022/NĐ-CP, Luật Giao dịch điện tử 2023 và Luật Dữ liệu (hiệu lực 01/07/2025).',
    Icon: Lock,
    points: [
      'Mật khẩu tài khoản được băm một chiều bằng thuật toán Argon2 trước khi lưu trữ; đội ngũ quản trị không thể xem được mật khẩu gốc của người dùng.',
      'Toàn bộ trao đổi giữa trình duyệt và máy chủ được truyền qua giao thức mã hóa HTTPS/TLS nhằm ngăn chặn nghe lén dữ liệu.',
      'Access Token phiên làm việc chỉ giữ trong bộ nhớ tạm (RAM) của trình duyệt; lưu trữ cục bộ chỉ ghi nhận định danh thiết bị phục vụ cảnh báo đăng nhập lạ và không sử dụng cookie quảng cáo bên thứ ba.',
    ],
  },
  {
    id: 'chia-se-du-lieu',
    step: 'Điều 06',
    title: 'Vai trò kiểm soát dữ liệu, Hạ tầng & Xử lý AI tự động',
    summary:
      'TKU E-Learning phân định rõ vai trò Bên kiểm soát dữ liệu / Bên xử lý dữ liệu và tuyệt đối không bán, cho thuê hay trao đổi dữ liệu học viên cho bên thứ ba quảng cáo.',
    Icon: ShieldAlert,
    points: [
      'Phân định vai trò dữ liệu: TKU Chemistry Center đóng vai trò Bên kiểm soát dữ liệu đối với tài khoản và hồ sơ học tập trên hệ thống; các nhà cung cấp hạ tầng kỹ thuật (lưu trữ đám mây, PostgreSQL, Google OAuth, Cloudinary, cổng email và mô hình AI) đóng vai trò Bên xử lý dữ liệu theo phạm vi tối thiểu được ủy quyền (không kèm mật khẩu hay thông tin thanh toán).',
      'Trong môi trường lớp học, giảng viên phụ trách chỉ xem được tiến độ và kết quả bài làm của học viên thuộc khóa học mình giảng dạy để hỗ trợ chuyên môn.',
      'Minh bạch xử lý tự động bằng AI (Luật 71/2025/QH15 & NĐ 356/2025/NĐ-CP): Các tính năng Gia sư AI và Phân tích điểm yếu AI Coach chỉ xử lý câu hỏi bài học hoặc thống kê câu làm sai để tham khảo học tập, không dùng AI ra quyết định kỷ luật hay thay thế đánh giá chính thức của giảng viên; chỉ cung cấp dữ liệu khi có yêu cầu hợp pháp bằng văn bản từ cơ quan nhà nước có thẩm quyền.',
    ],
  },
  {
    id: 'quyen-cua-hoc-vien',
    step: 'Điều 07',
    title: 'Quyền chủ thể dữ liệu (Luật 91/2025/QH15 & NĐ 356/2025/NĐ-CP)',
    summary:
      'Học viên và người giám hộ hợp pháp luôn toàn quyền kiểm soát, tải xuống bản sao hoặc xóa dữ liệu cá nhân của mình theo đúng Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định 356/2025/NĐ-CP.',
    Icon: UserCog,
    points: [
      'Quyền truy cập, chỉnh sửa & tải bản sao dữ liệu: Tự cập nhật họ tên, số điện thoại, ngày sinh tại Hồ sơ cá nhân hoặc tải xuống bản sao toàn bộ dữ liệu cá nhân & học tập (.json) tại mục Bảo mật & Quyền dữ liệu bất kỳ lúc nào.',
      'Quyền kiểm soát bảo mật & xóa dữ liệu AI: Đổi mật khẩu, thu hồi thiết bị đăng nhập từ xa và chủ động xóa từng phiên hoặc xóa toàn bộ lịch sử trò chuyện Gia sư AI ngay trên tài khoản.',
      'Quyền rút lại sự đồng ý & yêu cầu xóa tài khoản: Gửi yêu cầu qua Trung tâm Hỗ trợ hoặc Hotline/Zalo; hệ thống sẽ xử lý ngừng xử lý hoặc xóa dữ liệu theo quy định, ngoại trừ dữ liệu bắt buộc lưu giữ để xác thực chứng chỉ hoàn thành hoặc nghĩa vụ chứng từ hợp pháp.',
    ],
  },
  {
    id: 'tre-vi-thanh-nien-va-thoi-han',
    step: 'Điều 08',
    title: 'Bảo vệ học sinh dưới 16 tuổi & Thời hạn lưu trữ dữ liệu',
    summary:
      'Do nền tảng phục vụ học sinh THPT (bao gồm học sinh từ 15–18 tuổi), chúng tôi đặc biệt chú trọng nguyên tắc bảo vệ dữ liệu người chưa thành niên.',
    Icon: UserCheck,
    points: [
      'Việc thu thập và xử lý dữ liệu cá nhân chỉ thực hiện khi người dùng chủ động tick xác nhận đồng ý rõ ràng tại bước đăng ký tài khoản (không chọn sẵn mặc định).',
      'Học sinh dưới 16 tuổi cần đăng ký và sử dụng nền tảng dưới sự đồng ý, hướng dẫn và giám sát của cha mẹ hoặc người giám hộ hợp pháp.',
      'Dữ liệu tài khoản và lịch sử học tập được lưu trữ trong suốt thời gian tài khoản còn hoạt động để đảm bảo quyền lợi học tập, ôn lại câu sai và tra cứu chứng chỉ QR lâu dài, hoặc đến khi có yêu cầu xóa hợp lệ.',
    ],
  },
];

export const PrivacyPolicyPage: React.FC = () => {
  const { isAuthenticated, user } = useAuth();

  const securityLink =
    isAuthenticated && user?.role === 'STUDENT' ? '/profile/security' : '/support';
  const securityLinkLabel =
    isAuthenticated && user?.role === 'STUDENT'
      ? 'Mở cài đặt bảo mật tài khoản'
      : 'Xem hướng dẫn hỗ trợ bảo mật';

  return (
    <LegalDocumentLayout
      breadcrumbLabel="Chính sách bảo mật"
      heroTag="CHÍNH SÁCH BẢO MẬT & QUYỀN RIÊNG TƯ"
      heroTagIcon={<ShieldCheck size={14} />}
      heroSubtag="Minh bạch • An toàn • Tin cậy"
      heroTitle="Chính sách Bảo mật Thông tin Học viên TKU"
      heroDescription="Chúng tôi cam kết bảo vệ dữ liệu cá nhân, lịch sử học tập và quyền riêng tư của mỗi học viên và giảng viên khi học tập trực tuyến trên nền tảng TKU Chemistry Center."
      heroStats={HERO_STATS}
      highlightsAriaLabel="Tóm tắt nguyên tắc bảo mật"
      highlights={QUICK_HIGHLIGHTS}
      layoutAriaLabel="Nội dung chính sách bảo mật"
      tocTitle="Mục lục chính sách"
      tocAriaLabel="Điều hướng mục lục bảo mật"
      sections={POLICY_SECTIONS}
      sideNote={{
        title: 'Kiểm tra an toàn tài khoản',
        description:
          'Bạn có thể đổi mật khẩu, tải bản sao dữ liệu cá nhân hoặc xem hướng dẫn bảo vệ tài khoản trước đăng nhập lạ bất kỳ lúc nào.',
        linkTo: securityLink,
        linkLabel: securityLinkLabel,
        icon: <ShieldCheck size={16} />,
      }}
      metaAppliesTo="Học viên, Phụ huynh & Giảng viên TKU E-Learning"
      metaDateLabel="Cập nhật gần nhất"
      metaDateValue="2026"
      cta={{
        ariaLabel: 'Hỗ trợ và bắt đầu học tập',
        tagLabel: 'An tâm học tập cùng TKU',
        tagIcon: <ShieldCheck size={14} />,
        title: 'Có câu hỏi về quyền riêng tư hoặc bảo mật tài khoản?',
        description: `Đội ngũ ${SITE_BRAND_NAME} luôn sẵn sàng hỗ trợ giải đáp mọi thắc mắc về tài khoản, xác thực OTP, kích hoạt khóa học và bảo vệ dữ liệu học tập của bạn.`,
        bullets: [
          'Mã hóa kết nối HTTPS / TLS và bảo vệ thiết bị mới qua mã OTP email.',
          'Không quảng cáo, không bán hay chia sẻ dữ liệu học viên cho bên thứ ba.',
          'Học viên toàn quyền kiểm tra hồ sơ, xuất bản sao dữ liệu và quản lý bảo mật.',
        ],
        actionBox: {
          icon: <Lock size={19} />,
          eyebrow: 'Hỗ trợ tài khoản & Học vụ',
          title: 'Cần hỗ trợ nhanh về bảo mật?',
          description:
            'Xem hướng dẫn sử dụng chi tiết tại Trung tâm Hỗ trợ hoặc liên hệ trực tiếp bộ phận chăm sóc học viên để được xử lý kịp thời.',
          primaryTo: '/support',
          primaryLabel: 'Đến Trung tâm Hỗ trợ',
          primaryIcon: <MessageCircleQuestion size={16} />,
          secondaryTo: '/courses',
          secondaryLabel: 'Khám phá Khóa học',
          secondaryIcon: <BookOpen size={15} />,
        },
      }}
    />
  );
};

export default PrivacyPolicyPage;
