export type CskhMacroCategory = 'account' | 'billing' | 'learning_tech' | 'content';

export interface CskhMacroItem {
  id: string;
  category: CskhMacroCategory;
  categoryLabel: string;
  title: string;
  shortLabel: string;
  body: string;
}

/**
 * Bộ 8 mẫu câu trả lời nhanh CSKH 1 chạm dành riêng cho Admin trong khung Chat hỗ trợ.
 * Diễn đạt tiếng Việt đời thường, lịch sự, từng bước rõ ràng theo 4 tuyến hỗ trợ WordNest.
 */
export const CSKH_MACROS: readonly CskhMacroItem[] = [
  {
    id: 'otp_missing',
    category: 'account',
    categoryLabel: 'Tài khoản & Đăng nhập',
    title: 'Không thấy mã OTP email',
    shortLabel: 'Không thấy OTP',
    body:
      'Chào bạn, để nhận mã OTP nhanh nhất, bạn giúp mình kiểm tra 3 bước nhỏ nhé:\n' +
      '1. Kiểm tra mục Thư rác (Spam) hoặc tab Quảng cáo / Cập nhật trong hộp thư email.\n' +
      '2. Đối chiếu lại địa chỉ email bạn vừa nhập xem có dư khoảng trắng hoặc gõ nhầm ký tự không.\n' +
      '3. Đợi khoảng 60 giây rồi bấm "Gửi lại mã".\n' +
      'Nếu vẫn chưa thấy thư về, bạn nhắn giúp mình địa chỉ email đăng ký để mình kiểm tra ngay cho bạn nhé!',
  },
  {
    id: 'payos_pending',
    category: 'billing',
    categoryLabel: 'Thanh toán & Gói cước',
    title: 'Chuyển khoản PayOS chờ kích hoạt',
    shortLabel: 'PayOS chờ mở gói',
    body:
      'Chào bạn, hệ thống thanh toán tự động thường xác nhận và mở gói sau 10–30 giây kể từ lúc chuyển khoản thành công.\n' +
      'Bạn thử làm 3 bước nhanh này nhé:\n' +
      '1. Ngay trên màn hình chờ mã VietQR PayOS, bấm nút "Tôi đã chuyển khoản — Kiểm tra ngay" để hệ thống đối soát tức thì.\n' +
      '2. Tải lại trang (F5) hoặc thoát ra mở lại ứng dụng để làm mới quyền lợi.\n' +
      '3. Nếu gói vẫn chưa cập nhật sau 5 phút, bạn gửi giúp mình ảnh biên lai chuyển khoản (hoặc mã đơn hàng + email tài khoản) để mình đối soát và kích hoạt ngay cho bạn nhé!',
  },
  {
    id: 'device_limit',
    category: 'account',
    categoryLabel: 'Tài khoản & Đăng nhập',
    title: 'Đầy giới hạn 2–3 thiết bị',
    shortLabel: 'Đầy thiết bị',
    body:
      'Chào bạn, tài khoản của bạn hiện đã đạt giới hạn thiết bị đăng nhập đồng thời để bảo vệ tài khoản.\n' +
      'Bạn có thể tự giải phóng thiết bị cũ rất nhanh:\n' +
      '1. Trên thiết bị đang đăng nhập, vào mục Hồ sơ / Cài đặt → Thiết bị đang đăng nhập.\n' +
      '2. Bấm "Đăng xuất" ở thiết bị cũ bạn không còn sử dụng nữa.\n' +
      '3. Quay lại đăng nhập bình thường trên máy mới.\n' +
      'Nếu bạn không còn giữ máy cũ để vào đăng xuất, bạn nhắn giúp mình email tài khoản để mình hỗ trợ gỡ thiết bị cũ giúp bạn nhé!',
  },
  {
    id: 'audio_troubleshoot',
    category: 'learning_tech',
    categoryLabel: 'Kỹ thuật & Học tập',
    title: 'Lỗi âm thanh / Audio nghe',
    shortLabel: 'Lỗi Audio nghe',
    body:
      'Chào bạn, khi gặp lỗi không nghe thấy tiếng hoặc audio bị đứng, bạn thử kiểm tra nhanh 3 bước sau nhé:\n' +
      '1. Kiểm tra loa, tai nghe và chắc chắn máy không bị tắt tiếng hoặc bật chế độ im lặng.\n' +
      '2. Bấm tải lại trang (F5) và thử dùng trình duyệt Chrome hoặc Edge phiên bản mới nhất.\n' +
      '3. Kiểm tra lại kết nối Wi-Fi / 4G xem có đang chập chờn không.\n' +
      'Nếu vẫn chưa nghe được, bạn nhắn giúp mình tên bộ đề WordNest TOEIC và số câu đang nghe để đội kỹ thuật kiểm tra và xử lý ngay nhé!',
  },
  {
    id: 'question_report_thanks',
    category: 'content',
    categoryLabel: 'Nội dung đề thi',
    title: 'Cảm ơn báo lỗi câu hỏi',
    shortLabel: 'Cảm ơn báo lỗi đề',
    body:
      'Cảm ơn bạn rất nhiều đã báo lỗi chi tiết giúp bộ Đề Thực Chiến WordNest ngày càng chuẩn xác hơn!\n' +
      'Mình đã ghi nhận và chuyển ngay thông tin câu hỏi này sang bộ phận Học thuật để rà soát lại đề bài, đáp án và lời giải chi tiết.\n' +
      'Sau khi kiểm tra xong, hệ thống sẽ tự động cập nhật bản chỉnh sửa mới nhất đến mọi học viên. Chúc bạn ôn luyện thật hiệu quả nhé!',
  },
  {
    id: 'group_club_consult',
    category: 'billing',
    categoryLabel: 'Thanh toán & Gói cước',
    title: 'Tư vấn gói Nhóm / CLB / Lớp học',
    shortLabel: 'Tư vấn Nhóm/CLB',
    body:
      'Chào bạn, WordNest có chính sách ưu đãi riêng rất tiết kiệm dành cho nhóm bạn cùng học, câu lạc bộ sinh viên và giáo viên quản lý lớp học (có sẵn không gian giao bài và theo dõi tiến độ tại mục Lớp học).\n' +
      'Để mình gửi phương án phù hợp nhất, bạn cho mình xin 2 thông tin nhỏ nhé:\n' +
      '1. Số lượng thành viên dự kiến (VD: 5–10 bạn hay cả lớp 30+ bạn).\n' +
      '2. Thời gian dự định ôn thi (1 tháng, 3 tháng hay trọn học kỳ).\n' +
      'Mình sẽ tư vấn chi tiết ngay khi nhận tin từ bạn ạ!',
  },
  {
    id: 'fsrs_guide',
    category: 'learning_tech',
    categoryLabel: 'Kỹ thuật & Học tập',
    title: 'Hướng dẫn ôn từ vựng FSRS v5',
    shortLabel: 'Hướng dẫn ôn FSRS',
    body:
      'Chào bạn, hệ thống ôn từ vựng FSRS v5 trên WordNest sẽ tự động tính đúng thời điểm bạn sắp quên để nhắc ôn lại, giúp nhớ lâu mà không phải học thuộc lòng lặp lại nhàm chán.\n' +
      'Cách học hiệu quả nhất mỗi ngày:\n' +
      '1. Khi làm đề thi hoặc tra từ, bấm lưu ngay những từ mới/từ hay nhầm vào sổ từ.\n' +
      '2. Mỗi ngày dành 10–15 phút vào mục Từ vựng để ôn hết các thẻ đến hạn hôm nay.\n' +
      '3. Khi đánh giá mỗi thẻ (Quên / Khó / Tốt / Dễ), chọn thật đúng cảm nhận của mình để hệ thống sắp lịch chuẩn nhất nhé!',
  },
  {
    id: 'refund_7_days',
    category: 'billing',
    categoryLabel: 'Thanh toán & Gói cước',
    title: 'Xác nhận hoàn tiền trong 7 ngày',
    shortLabel: 'Hoàn tiền 7 ngày',
    body:
      'Chào bạn, WordNest đã tiếp nhận yêu cầu hỗ trợ hoàn tiền theo chính sách đảm bảo 7 ngày của bạn.\n' +
      'Để mình đối soát và hoàn tất sớm nhất, bạn gửi giúp mình 3 thông tin sau nhé:\n' +
      '1. Email đăng ký tài khoản WordNest và mã đơn hàng (hoặc ảnh biên lai chuyển khoản).\n' +
      '2. Lý do bạn muốn hoàn tiền (để đội ngũ cải thiện trải nghiệm tốt hơn).\n' +
      '3. Thông tin tài khoản ngân hàng nhận tiền hoàn (Tên ngân hàng, Số tài khoản, Chủ tài khoản).\n' +
      'Sau khi xác nhận đủ điều kiện, tiền sẽ được hoàn về tài khoản của bạn trong vòng 1–3 ngày làm việc ạ.',
  },
] as const;
