export type SupportCategory = 'all' | 'activation' | 'learning' | 'exam' | 'account';
export type SpecificCategory = Exclude<SupportCategory, 'all'>;

export interface FAQItem {
  id: string;
  category: SpecificCategory;
  categoryLabel: string;
  question: string;
  answerParagraphs: string[];
  bulletPoints?: string[];
  note?: string;
  tag: string;
}

export interface BrandAeoFaqItem {
  id: string;
  eyebrow: string;
  question: string;
  answer: string;
}

/**
 * Các câu hỏi định nghĩa thực thể phục vụ hiển thị AEO trên AboutPage và Schema FAQPage (/about).
 */
export const ABOUT_AEO_FAQS: BrandAeoFaqItem[] = [
  {
    id: 'about-what-is-tku',
    eyebrow: 'Định nghĩa nền tảng',
    question: 'TKU Chemistry Center (TKU E-Learning) là gì?',
    answer:
      'TKU Chemistry Center (còn gọi là TKU E-Learning hoặc Học Hóa cùng NDK) là nền tảng học Hóa học trực tuyến bằng tiếng Việt dành cho học sinh THPT Việt Nam từ lớp 10 đến lớp 12, ôn thi Tốt nghiệp THPT và Đánh giá năng lực. Tên gọi TKU viết tắt từ ba giá trị cốt lõi: Tư Duy • Kiến Thức • Ước Mơ.',
  },
  {
    id: 'about-brand-disambiguation',
    eyebrow: 'Phân biệt thương hiệu',
    question: 'TKU Chemistry Center có phải là trường đại học ở nước ngoài không?',
    answer:
      'Không. TKU Chemistry Center là hệ thống giáo dục trực tuyến chuyên sâu môn Hóa học bậc phổ thông tại Việt Nam (giảng dạy hoàn toàn bằng tiếng Việt theo chương trình GDPT mới cùng Thầy NDK), hoàn toàn độc lập và không liên quan đến Tamkang University tại Đài Loan.',
  },
  {
    id: 'about-learning-ecosystem',
    eyebrow: 'Công cụ & Lộ trình',
    question: 'Học viên nhận được gì khi học trên TKU Chemistry Center?',
    answer:
      'Học viên được học qua video bài giảng có lưu mốc tiến độ tự động, tải tài liệu PDF và Flashcards, thi thử trực tuyến có chấm điểm và lưu câu sai, tra cứu nhanh với Sổ tay Hóa học, hỏi đáp cùng Gia sư AI 24/7 và nhận chứng chỉ hoàn thành có mã QR xác thực công khai.',
  },
];

export const SUPPORT_FAQS: FAQItem[] = [
  {
    id: 'faq-1',
    category: 'activation',
    categoryLabel: 'Kích hoạt khóa học',
    question: 'Làm thế nào để kích hoạt khóa học bằng mã bản quyền (Key)?',
    answerParagraphs: [
      'Để kích hoạt khóa học bằng mã bản quyền (Key) được cung cấp bởi Ban tuyển sinh hoặc Giảng viên TKU, bạn thực hiện theo các bước chuẩn sau:',
      'Sau khi kích hoạt thành công, khóa học sẽ ngay lập tức được thêm vào danh sách "Khóa học của tôi", cho phép bạn học toàn bộ các bài giảng, làm bài tập và tải tài liệu không giới hạn.',
    ],
    bulletPoints: [
      'Bước 1: Đăng nhập vào tài khoản học sinh TKU của bạn.',
      'Bước 2: Truy cập trang chi tiết của khóa học bạn muốn đăng ký tham gia.',
      'Bước 3: Nhấn vào nút "Kích hoạt khóa học", nhập chính xác mã kích hoạt 16 ký tự được cấp.',
      'Bước 4: Nhấn "Xác nhận kích hoạt" để hoàn tất.',
    ],
    note: 'Lưu ý: Bạn cần kiểm tra kỹ ký tự viết hoa và số để tránh nhập sai mã.',
    tag: 'Mã kích hoạt Key',
  },
  {
    id: 'faq-2',
    category: 'activation',
    categoryLabel: 'Kích hoạt khóa học',
    question: 'Một mã kích hoạt có thể sử dụng cho nhiều tài khoản hoặc dùng lại được không?',
    answerParagraphs: [
      'Mỗi mã kích hoạt chỉ có giá trị sử dụng duy nhất một (01) lần và sẽ được liên kết trực tiếp với tài khoản học sinh kích hoạt đầu tiên.',
      'Toàn bộ lộ trình học tập, lịch sử nộp bài kiểm tra và điểm số tích lũy sẽ được bảo lưu trọn đời trên tài khoản đó. Nếu bạn nhập mã mà hệ thống báo "Mã đã được kích hoạt" hoặc "Mã không hợp lệ", hãy liên hệ Ban học vụ để được kiểm tra đối soát.',
    ],
    tag: 'Chính sách bản quyền',
  },
  {
    id: 'faq-3',
    category: 'learning',
    categoryLabel: 'Bài giảng & Học tập',
    question: 'Tôi có thể xem lại video bài giảng bao nhiêu lần và hệ thống có lưu tiến độ không?',
    answerParagraphs: [
      'Nền tảng học tập TKU không giới hạn số lần xem bài giảng của học sinh trong suốt thời hạn khóa học.',
      'Hệ thống tích hợp công nghệ ghi nhớ tiến độ thông minh, giúp bạn tiếp thu kiến thức khoa học và thuận tiện nhất.',
    ],
    bulletPoints: [
      'Không giới hạn lượt xem: Bạn có thể xem lại các phần lý thuyết hoặc dạng bài tập khó nhiều lần.',
      'Lưu mốc thời gian tự động: Hệ thống lưu chính xác giây xem dở để bạn tiếp tục bài học trên điện thoại hoặc máy tính.',
      'Tùy chỉnh tốc độ: Bạn có thể điều chỉnh tốc độ phát từ 0.75x đến 2.0x để phù hợp với nhịp độ tiếp thu của mình.',
      'Đánh dấu hoàn thành: Bài học sẽ tự động được đánh dấu hoàn thành khi bạn học đủ nội dung theo lộ trình.',
    ],
    tag: 'Video bài giảng',
  },
  {
    id: 'faq-4',
    category: 'learning',
    categoryLabel: 'Bài giảng & Học tập',
    question: 'Làm cách nào để tải tài liệu PDF bài tập và ghi chú khi đang xem bài giảng?',
    answerParagraphs: [
      'Trong phòng học trực tuyến của mỗi bài giảng, học sinh có thể tiếp cận tài liệu bổ trợ ngay bên cạnh video:',
    ],
    bulletPoints: [
      'Tài liệu đính kèm: Nhấp vào tab "Tài liệu & Tệp đính kèm" để tải về file PDF đề bài, tóm tắt lý thuyết chất lượng cao.',
      'Tính năng Ghi chú: Sử dụng khung ghi chú trực tiếp trong phòng học để lưu lại mẹo giải nhanh, công thức gắn liền với mốc thời gian của bài giảng.',
    ],
    tag: 'Tài liệu & Ghi chú',
  },
  {
    id: 'faq-5',
    category: 'learning',
    categoryLabel: 'Bài giảng & Học tập',
    question: 'Khi gặp câu hỏi khó hoặc chưa hiểu bản chất lý thuyết, tôi trao đổi với Giảng viên ở đâu?',
    answerParagraphs: [
      'Học sinh TKU được hỗ trợ giải đáp học thuật thông qua 2 kênh chính thức:',
    ],
    bulletPoints: [
      'Mục Hỏi đáp chuyên sâu: Nhấn vào mục "Hỏi đáp" trên thanh Menu điều hướng, chọn khóa học và bài học liên quan để đặt câu hỏi. Đội ngũ Giảng viên TKU sẽ giải đáp chi tiết.',
      'Bình luận dưới bài học: Đặt câu hỏi trực tiếp tại khung thảo luận trong phòng học để được phản hồi nhanh theo đúng ngữ cảnh bài giảng.',
    ],
    tag: 'Hỗ trợ học vụ',
  },
  {
    id: 'faq-6',
    category: 'exam',
    categoryLabel: 'Kiểm tra & Đề thi',
    question: 'Quy trình làm bài kiểm tra trắc nghiệm online và nộp bài diễn ra như thế nào?',
    answerParagraphs: [
      'Hệ thống phòng thi trực tuyến của TKU được thiết kế chuẩn mực theo đúng cấu trúc thi tốt nghiệp THPT và ĐGNL:',
    ],
    bulletPoints: [
      'Bắt đầu làm bài: Chọn bài kiểm tra trong khóa học, nhấn "Bắt đầu làm bài" để hệ thống khởi tạo đề thi và đồng hồ đếm ngược.',
      'Bảng điều hướng câu hỏi: Ma trận câu hỏi giúp bạn dễ dàng theo dõi các câu đã làm, chưa làm hoặc đánh dấu xem lại.',
      'Tự động lưu bài làm: Mỗi khi bạn chọn đáp án, hệ thống lập tức ghi nhận dữ liệu an toàn.',
      'Thu bài tự động: Khi hết giờ, bài thi sẽ tự động được nộp nếu bạn chưa nhấn nút "Nộp bài".',
    ],
    tag: 'Phòng thi online',
  },
  {
    id: 'faq-7',
    category: 'exam',
    categoryLabel: 'Kiểm tra & Đề thi',
    question: 'Sau khi nộp bài thi, tôi có thể xem lại lời giải chi tiết và đáp án đúng không?',
    answerParagraphs: [
      'Có. Ngay sau khi nhấn Nộp bài, hệ thống sẽ chuyển đến trang Kết quả thi toàn diện:',
      'Bạn có thể rà soát lại từng câu hỏi, đối chiếu đáp án đã chọn với đáp án chuẩn kèm lời giải chi tiết từ Giảng viên, đồng thời hệ thống tự động lưu các câu sai vào Kho câu sai để ôn luyện lại.',
    ],
    tag: 'Lời giải chi tiết',
  },
  {
    id: 'faq-8',
    category: 'account',
    categoryLabel: 'Tài khoản & Kỹ thuật',
    question: 'Tôi có thể đăng nhập tài khoản trên nhiều thiết bị (điện thoại, máy tính) không?',
    answerParagraphs: [
      'Tài khoản học sinh TKU có thể đăng nhập trên nhiều thiết bị như Máy tính (PC/Laptop), Điện thoại di động (iOS/Android) và Máy tính bảng.',
      'Tuy nhiên, để bảo vệ bản quyền khóa học và an toàn tài khoản cá nhân, hệ thống áp dụng cơ chế giám sát phiên đăng nhập. Nếu phát hiện chia sẻ tài khoản bất thường, tài khoản có thể bị giới hạn truy cập để bảo vệ quyền lợi người học.',
    ],
    tag: 'Thiết bị & Bảo mật',
  },
  {
    id: 'faq-9',
    category: 'account',
    categoryLabel: 'Tài khoản & Kỹ thuật',
    question: 'Làm thế nào để đổi mật khẩu hoặc khôi phục khi quên mật khẩu đăng nhập?',
    answerParagraphs: [
      'Bạn có thể chủ động quản lý thông tin bảo mật của mình bằng các cách sau:',
    ],
    bulletPoints: [
      'Đổi mật khẩu: Sau khi đăng nhập, nhấp vào tên đại diện của bạn ở góc phải thanh điều hướng > Chọn "Bảo mật" để đổi mật khẩu mới.',
      'Quên mật khẩu: Tại trang Đăng nhập, bấm vào liên kết "Quên mật khẩu?", nhập email đã đăng ký tài khoản để nhận hướng dẫn đặt lại mật khẩu.',
    ],
    note: 'Nếu không nhớ email đăng ký, bạn có thể liên hệ trực tiếp với Giảng viên hoặc Ban quản trị lớp để được hỗ trợ cấp lại thông tin.',
    tag: 'Quên mật khẩu',
  },
  {
    id: 'faq-10',
    category: 'account',
    categoryLabel: 'Tài khoản & Kỹ thuật',
    question: 'Video bài giảng bị gián đoạn, mờ hoặc không tải được thì xử lý thế nào?',
    answerParagraphs: [
      'Nếu bạn gặp sự cố khi phát video bài giảng, vui lòng thử các giải pháp kỹ thuật nhanh sau:',
    ],
    bulletPoints: [
      'Kiểm tra kết nối mạng Internet của thiết bị, đảm bảo đường truyền ổn định.',
      'Chọn độ phân giải video phù hợp: Nhấn biểu tượng cài đặt trên trình phát video và thử chọn 720p hoặc 480p nếu mạng yếu.',
      'Tải lại trang web (F5 hoặc Ctrl+F5) hoặc xóa bộ nhớ đệm (cache) của trình duyệt.',
      'Ưu tiên sử dụng trình duyệt web hiện đại như Google Chrome, Microsoft Edge hoặc Safari phiên bản mới nhất.',
    ],
    tag: 'Khắc phục sự cố mạng',
  },
];

/** Ghép đoạn văn, gạch đầu dòng và ghi chú thành câu trả lời chuẩn cho JSON-LD FAQPage. */
export function formatFaqItemAnswer(item: FAQItem): string {
  const parts = [...item.answerParagraphs, ...(item.bulletPoints ?? [])];
  if (item.note) {
    parts.push(item.note);
  }
  return parts.join(' ');
}
