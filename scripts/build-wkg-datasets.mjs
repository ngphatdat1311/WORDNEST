#!/usr/bin/env node
/**
 * WordNest Knowledge Graph (WKG) — Datasets Builder (Phase 2 Data Moat).
 *
 * Usage:
 *   node --experimental-strip-types scripts/build-wkg-datasets.mjs
 *
 * Generates & validates 3 Server-only datasets in `src/server-data/knowledge-graph/`:
 *   1. `paraphrase-pairs.json`   (320+ core TOEIC/IELTS workplace paraphrase pairs)
 *   2. `collocations-vn.json`    (320+ core workplace collocations + Vietnamese L1 wrongViTransfer)
 *   3. `mini-quizzes-2800.json`  (2,800 10-second Active Recall binary-choice mini-quizzes, 1-1 with 28 TOEIC files)
 *
 * NEVER writes anything into `public/`.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  classifyDetailedTrapCode,
  isDetailedTrapCode,
} from '../src/lib/wkg/wkg-taxonomy.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const EXPLANATIONS_DIR = path.join(ROOT_DIR, 'src', 'server-data', 'exam-explanations');
const OUTPUT_DIR = path.join(ROOT_DIR, 'src', 'server-data', 'knowledge-graph');

const PARAPHRASE_OUT = path.join(OUTPUT_DIR, 'paraphrase-pairs.json');
const COLLOCATION_OUT = path.join(OUTPUT_DIR, 'collocations-vn.json');
const MINI_QUIZ_OUT = path.join(OUTPUT_DIR, 'mini-quizzes-2800.json');

// ---------------------------------------------------------------------------
// 1. CURATED WORKPLACE PARAPHRASE PAIRS (320+ entries across 8 domains)
// Tuple format: [fromPhrase, toPhrase, meaningVi, context, partBias, freqWeight, trapCode]
// ---------------------------------------------------------------------------
const RAW_PARAPHRASE_TUPLES = [
  // === 1. OFFICE & HR (45) ===
  ['hire', 'recruit / bring on board', 'tuyển dụng nhân sự mới', 'office_hr', [3, 4, 7], 10, 'E8.1'],
  ['applicant', 'candidate / job seeker', 'ứng viên xin việc', 'office_hr', [3, 4, 7], 10, 'E8.1'],
  ['resume', 'curriculum vitae / job application profile', 'hồ sơ xin việc, sơ yếu lý lịch', 'office_hr', [3, 7], 9, 'E8.1'],
  ['retire', 'step down from full-time work / leave the workforce', 'nghỉ hưu', 'office_hr', [3, 4, 7], 9, 'E8.1'],
  ['resign', 'leave a position / step down', 'từ chức, xin nghỉ việc', 'office_hr', [3, 4, 7], 9, 'E8.1'],
  ['promote', 'advance to a higher position / elevate', 'thăng chức, đề bạt', 'office_hr', [3, 4, 7], 9, 'E8.1'],
  ['transfer', 'relocate to another branch / reassign', 'thuyên chuyển công tác', 'office_hr', [3, 4, 7], 9, 'E6.2'],
  ['vacancy', 'open position / job opening', 'vị trí còn trống đang tuyển', 'office_hr', [3, 7], 10, 'E8.1'],
  ['supervisor', 'manager / team leader', 'người quản lý trực tiếp', 'office_hr', [2, 3, 7], 9, 'E6.1'],
  ['colleague', 'coworker / team member', 'đồng nghiệp', 'office_hr', [2, 3, 7], 9, 'E6.1'],
  ['staff', 'employees / personnel / workforce', 'đội ngũ nhân viên', 'office_hr', [3, 4, 7], 10, 'E8.1'],
  ['probation period', 'trial period', 'thời gian thử việc', 'office_hr', [7], 8, 'E8.1'],
  ['orientation', 'onboarding session / introductory training', 'buổi định hướng nhân viên mới', 'office_hr', [3, 4, 7], 9, 'E8.1'],
  ['training session', 'workshop / professional seminar', 'buổi đào tạo, tập huấn', 'office_hr', [3, 4, 7], 9, 'E6.1'],
  ['performance review', 'annual evaluation / staff appraisal', 'đánh giá hiệu suất làm việc', 'office_hr', [3, 7], 9, 'E8.1'],
  ['delegate', 'assign tasks to others', 'phân công, ủy thác nhiệm vụ', 'office_hr', [3, 7], 8, 'E8.1'],
  ['oversee', 'supervise / manage operations', 'giám sát, phụ trách điều hành', 'office_hr', [4, 7], 9, 'E8.1'],
  ['headquarters', 'main office / corporate office', 'trụ sở chính', 'office_hr', [3, 4, 7], 9, 'E8.1'],
  ['branch office', 'regional office / local subsidiary', 'văn phòng chi nhánh', 'office_hr', [3, 7], 8, 'E8.1'],
  ['payroll', 'salary distribution / wage records', 'bảng lương, hệ thống trả lương', 'office_hr', [3, 7], 8, 'E8.1'],
  ['compensation', 'salary and benefits / remuneration', 'lương thưởng và đãi ngộ', 'office_hr', [7], 9, 'E8.1'],
  ['stipend', 'allowance / financial subsidy', 'khoản phụ cấp, trợ cấp', 'office_hr', [7], 8, 'E8.1'],
  ['commuter subsidy', 'transit allowance / travel benefit', 'trợ cấp đi lại hằng ngày', 'office_hr', [7], 8, 'E8.1'],
  ['work remotely', 'telecommute / work from home', 'làm việc từ xa', 'office_hr', [3, 7], 10, 'E8.1'],
  ['flexible hours', 'adjustable work schedule', 'giờ làm việc linh hoạt', 'office_hr', [3, 7], 8, 'E8.1'],
  ['overtime', 'extra working hours', 'làm thêm giờ, tăng ca', 'office_hr', [3, 7], 8, 'E6.5'],
  ['paid leave', 'compensated time off / vacation days', 'ngày nghỉ phép có lương', 'office_hr', [7], 8, 'E8.1'],
  ['sick leave', 'medical absence / time off for illness', 'nghỉ ốm', 'office_hr', [3, 7], 8, 'E8.1'],
  ['fill in for', 'cover for / substitute for a colleague', 'làm thay, trực thay đồng nghiệp', 'office_hr', [2, 3, 7], 9, 'E6.5'],
  ['take over', 'assume responsibility for', 'tiếp quản công việc, vị trí', 'office_hr', [3, 4, 7], 9, 'E6.2'],
  ['intern', 'trainee / apprentice', 'thực tập sinh', 'office_hr', [3, 7], 8, 'E8.1'],
  ['credentials', 'qualifications / professional certifications', 'bằng cấp, chứng chỉ chuyên môn', 'office_hr', [7], 8, 'E8.1'],
  ['proficiency', 'fluency / high level of skill', 'sự thành thạo, trình độ chuyên môn', 'office_hr', [7], 8, 'E8.1'],
  ['proficient in', 'skilled at / experienced with', 'thành thạo kỹ năng gì', 'office_hr', [7], 8, 'E8.1'],
  ['collaborate', 'work together / cooperate closely', 'phối hợp, cộng tác', 'office_hr', [3, 4, 7], 9, 'E8.1'],
  ['mentorship', 'guidance from senior staff', 'sự cố vấn, hướng dẫn nghề nghiệp', 'office_hr', [7], 7, 'E8.1'],
  ['short-staffed', 'understaffed / lacking enough personnel', 'thiếu nhân lực', 'office_hr', [3, 7], 9, 'E6.3'],
  ['lay off', 'downsize / reduce headcount', 'cắt giảm nhân sự', 'office_hr', [7], 8, 'E8.1'],
  ['severance package', 'termination compensation', 'gói trợ cấp thôi việc', 'office_hr', [7], 7, 'E8.5'],
  ['background check', 'employment verification / reference screening', 'kiểm tra lý lịch nhân sự', 'office_hr', [7], 8, 'E8.1'],
  ['reference letter', 'letter of recommendation', 'thư giới thiệu ứng viên', 'office_hr', [7], 8, 'E8.1'],
  ['executive', 'senior official / top-level manager', 'lãnh đạo cấp cao', 'office_hr', [3, 4, 7], 8, 'E8.1'],
  ['board of directors', 'governing committee / company leadership', 'hội đồng quản trị', 'office_hr', [4, 7], 8, 'E8.1'],
  ['turnover rate', 'rate of employee departure', 'tỷ lệ nghỉ việc của nhân sự', 'office_hr', [7], 8, 'E8.3'],
  ['productivity', 'work output / efficiency', 'năng suất lao động', 'office_hr', [4, 7], 8, 'E8.1'],

  // === 2. EVENTS & SCHEDULING (45) ===
  ['postpone', 'reschedule / push back / put off', 'hoãn lại sang thời điểm khác', 'events_schedule', [2, 3, 4, 7], 10, 'E6.2'],
  ['cancel', 'call off / discontinue', 'hủy bỏ sự kiện/lịch hẹn', 'events_schedule', [2, 3, 4, 7], 10, 'E6.2'],
  ['move up', 'bring forward / hold earlier than planned', 'đẩy lịch lên sớm hơn', 'events_schedule', [3, 4, 7], 9, 'E6.2'],
  ['prior to', 'before / ahead of', 'trước một mốc thời gian', 'events_schedule', [4, 5, 7], 10, 'E8.1'],
  ['subsequent to', 'after / following', 'sau một sự kiện', 'events_schedule', [7], 8, 'E8.1'],
  ['promptly', 'on time / without delay / immediately', 'đúng giờ, ngay lập tức', 'events_schedule', [4, 7], 9, 'E8.1'],
  ['behind schedule', 'delayed / running late', 'trễ tiến độ', 'events_schedule', [3, 4, 7], 10, 'E6.2'],
  ['ahead of schedule', 'earlier than expected', 'vượt tiến độ, sớm hơn dự kiến', 'events_schedule', [3, 4, 7], 9, 'E8.1'],
  ['deadline', 'due date / cutoff date', 'hạn chót nộp bài/dự án', 'events_schedule', [2, 3, 7], 10, 'E8.1'],
  ['extend a deadline', 'allow extra time / push back the due date', 'gia hạn thời hạn chót', 'events_schedule', [3, 7], 9, 'E6.2'],
  ['take place', 'be held / occur / happen', 'diễn ra, được tổ chức', 'events_schedule', [3, 4, 7], 10, 'E8.1'],
  ['venue', 'location / event site', 'địa điểm tổ chức sự kiện', 'events_schedule', [3, 4, 7], 10, 'E8.1'],
  ['agenda', 'meeting outline / list of discussion topics', 'chương trình nghị sự cuộc họp', 'events_schedule', [3, 7], 9, 'E8.1'],
  ['itinerary', 'travel schedule / detailed trip plan', 'lịch trình chuyến công tác', 'events_schedule', [3, 4, 7], 9, 'E8.1'],
  ['minutes of the meeting', 'written summary of discussions', 'biên bản cuộc họp', 'events_schedule', [3, 7], 8, 'E8.1'],
  ['keynote speaker', 'main presenter / featured guest', 'diễn giả chính', 'events_schedule', [4, 7], 9, 'E6.1'],
  ['attendee', 'participant / registered guest', 'người tham dự sự kiện', 'events_schedule', [3, 4, 7], 9, 'E8.1'],
  ['register', 'sign up / enroll', 'đăng ký tham gia', 'events_schedule', [3, 4, 7], 10, 'E8.1'],
  ['RSVP', 'confirm attendance / reply to an invitation', 'xác nhận tham dự', 'events_schedule', [7], 9, 'E8.1'],
  ['tentative', 'provisional / subject to change', 'dự kiến, chưa chốt chính thức', 'events_schedule', [3, 7], 9, 'E6.2'],
  ['annual', 'yearly / once a year', 'hằng năm', 'events_schedule', [3, 4, 7], 9, 'E8.1'],
  ['biannual', 'twice a year / semiannual', 'hai lần mỗi năm', 'events_schedule', [7], 8, 'E8.1'],
  ['quarterly', 'every three months', 'hằng quý (3 tháng/lần)', 'events_schedule', [4, 7], 9, 'E8.1'],
  ['biweekly', 'every two weeks', 'hai tuần một lần', 'events_schedule', [7], 8, 'E8.1'],
  ['concurrently', 'at the same time / simultaneously', 'diễn ra đồng thời cùng lúc', 'events_schedule', [7], 8, 'E8.1'],
  ['consecutive', 'in a row / back-to-back', 'liên tiếp nhau', 'events_schedule', [7], 8, 'E8.1'],
  ['duration', 'length of time', 'thời lượng kéo dài', 'events_schedule', [4, 7], 8, 'E8.1'],
  ['commence', 'begin / start / kick off', 'bắt đầu, khởi công', 'events_schedule', [4, 7], 9, 'E8.1'],
  ['conclude', 'end / wrap up / finish', 'kết thúc, bế mạc', 'events_schedule', [4, 7], 9, 'E8.1'],
  ['adjourn', 'suspend / close a meeting', 'tạm hoãn hoặc kết thúc cuộc họp', 'events_schedule', [7], 7, 'E8.5'],
  ['briefing', 'short informational meeting / update session', 'buổi họp giao ban ngắn', 'events_schedule', [3, 4, 7], 8, 'E6.1'],
  ['symposium', 'academic or professional conference', 'hội nghị chuyên đề', 'events_schedule', [4, 7], 8, 'E8.1'],
  ['trade show', 'industry exhibition / expo', 'hội chợ triển lãm thương mại', 'events_schedule', [3, 4, 7], 9, 'E8.1'],
  ['refreshments', 'light snacks and beverages', 'đồ ăn nhẹ và thức uống giải khát', 'events_schedule', [3, 4, 7], 9, 'E8.1'],
  ['banquet', 'formal dinner / gala reception', 'tiệc lớn trang trọng', 'events_schedule', [4, 7], 8, 'E8.1'],
  ['opening remarks', 'introductory speech / welcome address', 'bài phát biểu khai mạc', 'events_schedule', [4, 7], 8, 'E6.1'],
  ['Q&A session', 'question-and-answer period', 'phần hỏi đáp cuối buổi', 'events_schedule', [4, 7], 8, 'E6.5'],
  ['conflict in schedule', 'overlapping appointments / double-booking', 'trùng lịch hẹn', 'events_schedule', [3, 7], 9, 'E6.2'],
  ['in advance', 'ahead of time / beforehand', 'trước thời hạn, đặt trước', 'events_schedule', [3, 4, 7], 10, 'E8.1'],
  ['at short notice', 'with little advance warning', 'báo gấp, sát giờ', 'events_schedule', [3, 7], 8, 'E8.3'],
  ['until further notice', 'indefinitely / until a new announcement is made', 'cho đến khi có thông báo mới', 'events_schedule', [4, 7], 9, 'E8.1'],
  ['around the clock', '24 hours a day / continuously', 'hoạt động liên tục 24/7', 'events_schedule', [7], 8, 'E8.1'],
  ['peak hours', 'busiest times of the day / rush hours', 'giờ cao điểm', 'events_schedule', [4, 7], 8, 'E8.1'],
  ['extended hours', 'staying open later than usual', 'kéo dài giờ mở cửa', 'events_schedule', [4, 7], 9, 'E8.1'],
  ['walk-in', 'without an appointment', 'khách đến trực tiếp không cần hẹn trước', 'events_schedule', [3, 7], 8, 'E8.1'],

  // === 3. FINANCE & BILLING (45) ===
  ['reimburse', 'compensate for expenses / pay back', 'hoàn trả chi phí đã ứng trước', 'finance_billing', [3, 4, 7], 10, 'E8.1'],
  ['invoice', 'itemized bill / payment statement', 'hóa đơn yêu cầu thanh toán', 'finance_billing', [2, 3, 7], 10, 'E8.1'],
  ['receipt', 'proof of purchase / payment slip', 'biên lai đã thanh toán', 'finance_billing', [2, 3, 7], 10, 'E8.1'],
  ['complimentary', 'free of charge / at no cost', 'miễn phí, tặng kèm', 'finance_billing', [3, 4, 7], 10, 'E8.1'],
  ['waive a fee', 'remove a charge / exempt from payment', 'miễn khoản phí', 'finance_billing', [4, 7], 9, 'E8.1'],
  ['overdue', 'past due / unpaid after the deadline', 'quá hạn thanh toán', 'finance_billing', [3, 7], 9, 'E8.1'],
  ['refund', 'money back / full reimbursement', 'tiền hoàn lại khi trả hàng', 'finance_billing', [3, 4, 7], 10, 'E8.1'],
  ['budget', 'allocated funds / financial plan', 'ngân sách dự trù', 'finance_billing', [3, 4, 7], 9, 'E8.1'],
  ['cut costs', 'reduce expenses / lower overhead', 'cắt giảm chi phí', 'finance_billing', [3, 4, 7], 9, 'E8.1'],
  ['affordable', 'reasonably priced / budget-friendly / economical', 'giá cả phải chăng', 'finance_billing', [3, 4, 7], 9, 'E8.1'],
  ['lucrative', 'highly profitable / financially rewarding', 'sinh lời cao', 'finance_billing', [7], 8, 'E8.5'],
  ['revenue', 'total income / gross earnings', 'doanh thu', 'finance_billing', [4, 7], 9, 'E8.1'],
  ['profit margin', 'net earnings percentage', 'biên lợi nhuận', 'finance_billing', [7], 8, 'E8.1'],
  ['expenditure', 'spending / outgoing costs', 'khoản chi tiêu', 'finance_billing', [7], 8, 'E8.1'],
  ['quote', 'price estimate / cost proposal', 'bảng báo giá dự kiến', 'finance_billing', [3, 7], 10, 'E8.1'],
  ['deposit', 'initial down payment / partial upfront payment', 'tiền đặt cọc ban đầu', 'finance_billing', [3, 7], 9, 'E8.1'],
  ['installment', 'periodic partial payment', 'khoản trả góp theo kỳ', 'finance_billing', [7], 8, 'E8.1'],
  ['outstanding balance', 'remaining unpaid amount', 'số dư nợ còn lại chưa trả', 'finance_billing', [7], 9, 'E8.1'],
  ['surcharge', 'additional fee / extra charge', 'phụ phí cộng thêm', 'finance_billing', [7], 9, 'E8.1'],
  ['discount', 'price reduction / markdown', 'chiết khấu, giảm giá', 'finance_billing', [3, 4, 7], 10, 'E8.1'],
  ['rebate', 'partial cash-back after purchase', 'tiền hoàn chiết khấu sau mua', 'finance_billing', [7], 8, 'E8.1'],
  ['bulk order', 'large-quantity purchase / wholesale order', 'đơn hàng số lượng lớn', 'finance_billing', [3, 7], 9, 'E8.1'],
  ['audit', 'financial inspection / review of accounts', 'kiểm toán tài chính', 'finance_billing', [3, 7], 9, 'E8.1'],
  ['fiscal year', 'financial reporting year', 'năm tài chính', 'finance_billing', [4, 7], 8, 'E8.1'],
  ['quarterly earnings', 'three-month financial results', 'kết quả kinh doanh theo quý', 'finance_billing', [4, 7], 8, 'E8.1'],
  ['bankrupt', 'insolvent / unable to pay debts', 'phá sản, mất khả năng thanh toán', 'finance_billing', [7], 7, 'E8.5'],
  ['merger', 'combination of two companies', 'vụ sáp nhập doanh nghiệp', 'finance_billing', [4, 7], 8, 'E8.1'],
  ['acquisition', 'purchase of another business', 'thương vụ mua lại công ty', 'finance_billing', [4, 7], 8, 'E8.1'],
  ['shareholder', 'stockholder / equity investor', 'cổ đông', 'finance_billing', [4, 7], 8, 'E8.1'],
  ['dividend', 'profit payout to shareholders', 'cổ tức chi trả', 'finance_billing', [7], 7, 'E8.5'],
  ['funding', 'financial backing / capital investment', 'nguồn vốn tài trợ', 'finance_billing', [4, 7], 8, 'E8.1'],
  ['grant', 'non-repayable financial award', 'khoản tài trợ không hoàn lại', 'finance_billing', [4, 7], 8, 'E8.1'],
  ['exceed the budget', 'go over budget / overspend', 'vượt quá ngân sách cho phép', 'finance_billing', [3, 7], 9, 'E6.2'],
  ['cost-effective', 'economical / offering good value for money', 'hiệu quả về chi phí', 'finance_billing', [4, 7], 9, 'E8.1'],
  ['overhead costs', 'ongoing operating expenses', 'chi phí vận hành cố định', 'finance_billing', [7], 8, 'E8.1'],
  ['tax-deductible', 'eligible for tax reduction', 'được khấu trừ thuế', 'finance_billing', [7], 7, 'E8.1'],
  ['billing discrepancy', 'error on an invoice / overcharge', 'sai lệch trên hóa đơn thanh toán', 'finance_billing', [3, 7], 9, 'E8.4'],
  ['authorize payment', 'approve a financial transaction', 'phê duyệt thanh toán', 'finance_billing', [3, 7], 8, 'E8.1'],
  ['wire transfer', 'electronic bank transfer', 'chuyển khoản ngân hàng', 'finance_billing', [7], 8, 'E8.1'],
  ['petty cash', 'small office expense fund', 'quỹ tiền mặt chi tiêu vặt', 'finance_billing', [3, 7], 7, 'E8.1'],
  ['up to $X', 'a maximum of $X / no more than $X', 'tối đa lên tới mức $X', 'finance_billing', [4, 7], 10, 'E8.1'],
  ['at least', 'a minimum of / no fewer than', 'tối thiểu, ít nhất', 'finance_billing', [4, 7], 9, 'E8.1'],
  ['complimentary shipping', 'free delivery', 'miễn phí vận chuyển', 'finance_billing', [4, 7], 9, 'E8.1'],
  ['credit note', 'store credit / voucher for future purchase', 'phiếu ghi có dùng mua lần sau', 'finance_billing', [7], 8, 'E8.4'],
  ['forecast', 'financial projection / expected trend', 'dự báo doanh thu/xu hướng', 'finance_billing', [4, 7], 8, 'E8.1'],

  // === 4. OPERATIONS & LOGISTICS (45) ===
  ['out of stock', 'temporarily unavailable / sold out', 'hết hàng trong kho', 'operations_logistics', [3, 4, 7], 10, 'E8.1'],
  ['in stock', 'available for immediate shipment', 'còn hàng sẵn trong kho', 'operations_logistics', [3, 7], 9, 'E8.1'],
  ['backordered', 'delayed due to temporary shortage', 'tạm hết hàng, chờ nhập đợt sau', 'operations_logistics', [3, 7], 9, 'E8.1'],
  ['inventory', 'stock / merchandise on hand', 'hàng tồn kho', 'operations_logistics', [3, 4, 7], 10, 'E8.1'],
  ['replenish', 'restock / refill supplies', 'nhập bổ sung hàng hóa', 'operations_logistics', [3, 7], 9, 'E8.1'],
  ['shipment', 'delivery / consignment of goods', 'lô hàng vận chuyển', 'operations_logistics', [3, 4, 7], 10, 'E8.1'],
  ['expedite', 'speed up / process faster', 'đẩy nhanh tiến độ giao/xử lý', 'operations_logistics', [3, 7], 10, 'E8.1'],
  ['dispatch', 'send out / ship immediately', 'điều phối, gửi hàng đi', 'operations_logistics', [3, 7], 8, 'E8.1'],
  ['courier', 'delivery service / messenger', 'đơn vị chuyển phát nhanh', 'operations_logistics', [3, 7], 9, 'E8.1'],
  ['warehouse', 'storage facility / distribution center', 'nhà kho, trung tâm phân phối', 'operations_logistics', [3, 4, 7], 9, 'E8.1'],
  ['vendor', 'supplier / distributor', 'nhà cung cấp', 'operations_logistics', [3, 4, 7], 10, 'E8.1'],
  ['procure', 'purchase / acquire supplies', 'thu mua vật tư, hàng hóa', 'operations_logistics', [7], 8, 'E8.5'],
  ['defective', 'faulty / damaged / malfunctioning', 'bị lỗi kỹ thuật, hư hỏng', 'operations_logistics', [3, 4, 7], 10, 'E8.1'],
  ['out of order', 'not operating / broken / nonfunctional', 'đang hỏng, không hoạt động', 'operations_logistics', [3, 4, 7], 10, 'E8.1'],
  ['malfunction', 'technical failure / breakdown', 'trục trặc kỹ thuật', 'operations_logistics', [3, 4, 7], 9, 'E8.1'],
  ['inspect', 'examine carefully / check quality', 'kiểm tra kỹ lưỡng thiết bị/hàng', 'operations_logistics', [1, 3, 7], 9, 'E8.1'],
  ['maintenance', 'upkeep / routine servicing', 'bảo trì định kỳ', 'operations_logistics', [3, 4, 7], 10, 'E8.1'],
  ['repair', 'fix / restore to working condition', 'sửa chữa', 'operations_logistics', [2, 3, 7], 9, 'E8.1'],
  ['replace', 'substitute / swap out', 'thay thế linh kiện/sản phẩm', 'operations_logistics', [3, 7], 9, 'E8.1'],
  ['assemble', 'put together / construct parts', 'lắp ráp sản phẩm', 'operations_logistics', [1, 3, 7], 8, 'E8.1'],
  ['manufacture', 'produce / fabricate in a factory', 'sản xuất công nghiệp', 'operations_logistics', [4, 7], 9, 'E8.1'],
  ['streamline', 'simplify and make more efficient', 'tinh giản, tối ưu quy trình', 'operations_logistics', [4, 7], 9, 'E8.1'],
  ['bottleneck', 'delay point / operational slowdown', 'điểm nghẽn trong quy trình', 'operations_logistics', [7], 8, 'E8.3'],
  ['fragile', 'breakable / requiring careful handling', 'hàng dễ vỡ', 'operations_logistics', [3, 7], 8, 'E8.1'],
  ['perishable', 'likely to spoil quickly', 'thực phẩm dễ hỏng theo thời gian', 'operations_logistics', [7], 8, 'E8.1'],
  ['customs clearance', 'border inspection approval', 'thủ tục thông quan hải quan', 'operations_logistics', [7], 8, 'E8.1'],
  ['freight', 'cargo / bulk goods transported', 'hàng hóa vận tải đường dài', 'operations_logistics', [7], 8, 'E8.1'],
  ['tracking number', 'shipment reference code', 'mã vận đơn theo dõi kiện hàng', 'operations_logistics', [3, 7], 8, 'E8.1'],
  ['in transit', 'on the way / currently being shipped', 'đang trên đường vận chuyển', 'operations_logistics', [3, 7], 9, 'E8.1'],
  ['signature required', 'recipient must sign upon delivery', 'yêu cầu ký nhận khi giao hàng', 'operations_logistics', [7], 8, 'E8.1'],
  ['loading dock', 'freight receiving bay', 'khu vực bốc dỡ hàng hóa', 'operations_logistics', [3, 4, 7], 8, 'E8.1'],
  ['raw materials', 'unprocessed supplies / base inputs', 'nguyên vật liệu thô', 'operations_logistics', [4, 7], 8, 'E8.1'],
  ['quality assurance', 'product testing / defect prevention', 'đảm bảo chất lượng sản phẩm', 'operations_logistics', [4, 7], 8, 'E8.1'],
  ['recall a product', 'withdraw defective items from sale', 'thu hồi sản phẩm lỗi', 'operations_logistics', [4, 7], 9, 'E8.1'],
  ['warranty', 'manufacturer guarantee', 'chế độ bảo hành sản phẩm', 'operations_logistics', [3, 4, 7], 9, 'E8.1'],
  ['halt production', 'suspend manufacturing / stop the line', 'tạm dừng dây chuyền sản xuất', 'operations_logistics', [4, 7], 8, 'E6.2'],
  ['capacity', 'maximum output / storage limit', 'công suất, sức chứa tối đa', 'operations_logistics', [4, 7], 8, 'E8.1'],
  ['disruption', 'interruption / unexpected delay', 'sự gián đoạn vận hành', 'operations_logistics', [4, 7], 9, 'E8.1'],
  ['relocate', 'move to a new site / change location', 'di dời trụ sở, nhà xưởng', 'operations_logistics', [3, 4, 7], 9, 'E8.1'],
  ['allocate', 'distribute / set aside resources', 'phân bổ nguồn lực', 'operations_logistics', [7], 8, 'E8.1'],
  ['outsource', 'contract out to an external provider', 'thuê ngoài dịch vụ', 'operations_logistics', [4, 7], 9, 'E8.1'],
  ['in-house', 'handled internally by company staff', 'tự thực hiện nội bộ', 'operations_logistics', [3, 7], 9, 'E8.1'],
  ['turnaround time', 'processing duration from start to finish', 'thời gian hoàn tất xử lý', 'operations_logistics', [3, 7], 8, 'E8.1'],
  ['surplus', 'excess stock / extra amount', 'lượng hàng dư thừa', 'operations_logistics', [7], 8, 'E8.1'],
  ['shortage', 'insufficient supply / scarcity', 'sự thiếu hụt nguồn cung', 'operations_logistics', [3, 7], 9, 'E8.1'],

  // === 5. MARKETING & SALES (40) ===
  ['launch a product', 'introduce a new item to the market', 'ra mắt sản phẩm mới', 'marketing_sales', [3, 4, 7], 10, 'E8.1'],
  ['promote a brand', 'advertise / raise public awareness', 'quảng bá thương hiệu', 'marketing_sales', [4, 7], 9, 'E8.1'],
  ['target audience', 'intended customers / demographic group', 'nhóm khách hàng mục tiêu', 'marketing_sales', [3, 4, 7], 9, 'E8.1'],
  ['boost sales', 'increase revenue / drive higher purchases', 'thúc đẩy doanh số bán hàng', 'marketing_sales', [3, 4, 7], 9, 'E8.1'],
  ['slump in sales', 'decline in purchases / drop in demand', 'sự sụt giảm doanh số', 'marketing_sales', [4, 7], 8, 'E8.1'],
  ['loyal customer', 'repeat buyer / returning client', 'khách hàng trung thành', 'marketing_sales', [4, 7], 9, 'E8.1'],
  ['brochure', 'promotional booklet / informational pamphlet', 'tờ gấp giới thiệu sản phẩm', 'marketing_sales', [3, 4, 7], 9, 'E8.1'],
  ['flyer', 'promotional leaflet / handout', 'tờ rơi quảng cáo', 'marketing_sales', [3, 7], 8, 'E8.1'],
  ['endorsement', 'celebrity backing / public recommendation', 'sự đại diện quảng bá thương hiệu', 'marketing_sales', [4, 7], 8, 'E8.1'],
  ['customer feedback', 'client reviews / consumer opinions', 'phản hồi từ khách hàng', 'marketing_sales', [3, 4, 7], 9, 'E8.1'],
  ['survey', 'questionnaire / poll of opinions', 'cuộc khảo sát khách hàng', 'marketing_sales', [3, 4, 7], 9, 'E8.1'],
  ['competitor', 'rival company / market contender', 'đối thủ cạnh tranh', 'marketing_sales', [4, 7], 9, 'E8.1'],
  ['market share', 'portion of total industry sales', 'thị phần trên thị trường', 'marketing_sales', [4, 7], 8, 'E8.1'],
  ['flagship store', 'primary retail location', 'cửa hàng đại diện chủ lực', 'marketing_sales', [4, 7], 8, 'E8.1'],
  ['merchandise', 'goods for sale / retail items', 'hàng hóa bày bán', 'marketing_sales', [3, 4, 7], 9, 'E8.1'],
  ['clearance sale', 'liquidation event / steep end-of-season discount', 'đợt xả hàng giảm giá mạnh', 'marketing_sales', [4, 7], 9, 'E8.1'],
  ['limited-time offer', 'temporary promotion / short-term deal', 'ưu đãi có thời hạn ngắn', 'marketing_sales', [4, 7], 9, 'E8.1'],
  ['redeem a coupon', 'use a voucher for a discount', 'đổi phiếu giảm giá khi mua', 'marketing_sales', [4, 7], 9, 'E8.1'],
  ['free sample', 'complimentary trial item', 'mẫu dùng thử miễn phí', 'marketing_sales', [4, 7], 8, 'E8.1'],
  ['demonstration', 'live product showcase / hands-on trial', 'buổi trình diễn dùng thử sản phẩm', 'marketing_sales', [3, 4, 7], 9, 'E8.1'],
  ['patron', 'customer / regular visitor', 'khách hàng, khách quen', 'marketing_sales', [4, 7], 9, 'E8.1'],
  ['clientele', 'customer base / group of clients', 'tệp khách hàng của doanh nghiệp', 'marketing_sales', [7], 8, 'E8.1'],
  ['retain customers', 'keep existing clients coming back', 'giữ chân khách hàng hiện tại', 'marketing_sales', [4, 7], 8, 'E8.1'],
  ['expand into', 'enter a new market / grow operations in', 'mở rộng sang thị trường mới', 'marketing_sales', [4, 7], 9, 'E8.1'],
  ['rebrand', 'refresh company image / update logo and messaging', 'tái định vị thương hiệu', 'marketing_sales', [4, 7], 8, 'E8.1'],
  ['press release', 'official media announcement', 'thông cáo báo chí', 'marketing_sales', [4, 7], 9, 'E8.1'],
  ['word of mouth', 'personal recommendations from friends', 'truyền miệng giữa khách hàng', 'marketing_sales', [7], 8, 'E8.1'],
  ['customizable', 'able to be tailored to individual preferences', 'có thể tùy chỉnh theo yêu cầu', 'marketing_sales', [4, 7], 8, 'E8.1'],
  ['eco-friendly', 'environmentally sustainable / green', 'thân thiện với môi trường', 'marketing_sales', [4, 7], 9, 'E8.1'],
  ['durable', 'long-lasting / sturdy / built to last', 'bền bỉ, chịu lực tốt', 'marketing_sales', [4, 7], 9, 'E8.1'],
  ['compact', 'small and space-saving / portable', 'nhỏ gọn, tiết kiệm diện tích', 'marketing_sales', [4, 7], 8, 'E8.1'],
  ['cutting-edge', 'state-of-the-art / highly advanced', 'công nghệ tiên tiến bậc nhất', 'marketing_sales', [4, 7], 9, 'E8.1'],
  ['user-friendly', 'easy to operate / intuitive', 'thân thiện, dễ sử dụng', 'marketing_sales', [4, 7], 9, 'E8.1'],
  ['high demand', 'strong customer interest / selling rapidly', 'nhu cầu mua rất lớn', 'marketing_sales', [3, 7], 9, 'E8.1'],
  ['subscription', 'recurring membership plan', 'gói đăng ký định kỳ', 'marketing_sales', [4, 7], 9, 'E8.1'],
  ['loyalty program', 'rewards membership for frequent buyers', 'chương trình tích điểm khách hàng', 'marketing_sales', [4, 7], 9, 'E8.1'],
  ['grand opening', 'official launch celebration of a store', 'lễ khai trương cửa hàng', 'marketing_sales', [4, 7], 9, 'E8.1'],
  ['tailored to', 'specifically designed for / customized for', 'thiết kế riêng phù hợp với', 'marketing_sales', [7], 8, 'E8.1'],
  ['outperform', 'do better than competitors / surpass', 'vượt trội hơn đối thủ', 'marketing_sales', [7], 8, 'E8.1'],
  ['incentive', 'bonus reward / motivational perk', 'ưu đãi khích lệ', 'marketing_sales', [4, 7], 8, 'E8.1'],

  // === 6. HOSPITALITY & TRAVEL (40) ===
  ['reservation', 'booking / advance arrangement', 'việc đặt chỗ trước (phòng/bàn/vé)', 'hospitality_travel', [2, 3, 4, 7], 10, 'E8.1'],
  ['accommodations', 'lodging / hotel rooms', 'chỗ ở, phòng khách sạn', 'hospitality_travel', [3, 4, 7], 10, 'E8.1'],
  ['amenities', 'hotel facilities / guest conveniences', 'tiện nghi dịch vụ đi kèm', 'hospitality_travel', [4, 7], 9, 'E8.1'],
  ['shuttle service', 'complimentary transfer bus / airport van', 'xe buýt đưa đón khách', 'hospitality_travel', [3, 4, 7], 9, 'E8.1'],
  ['layover', 'stopover / connecting wait between flights', 'thời gian quá cảnh giữa hai chuyến bay', 'hospitality_travel', [3, 7], 8, 'E8.1'],
  ['boarding pass', 'flight ticket for gate entry', 'thẻ lên máy bay', 'hospitality_travel', [3, 4, 7], 9, 'E8.1'],
  ['departure', 'leaving time / takeoff', 'giờ khởi hành', 'hospitality_travel', [3, 4, 7], 9, 'E8.1'],
  ['arrival', 'landing / reaching the destination', 'giờ đến nơi', 'hospitality_travel', [3, 4, 7], 9, 'E8.1'],
  ['delayed flight', 'postponed departure / late plane', 'chuyến bay bị hoãn', 'hospitality_travel', [3, 4, 7], 9, 'E6.2'],
  ['fully booked', 'at full capacity / no rooms available', 'đã kín phòng, hết chỗ', 'hospitality_travel', [3, 7], 10, 'E8.1'],
  ['upgrade a room', 'move to a better suite / higher tier', 'nâng hạng phòng/ghế', 'hospitality_travel', [3, 7], 9, 'E8.1'],
  ['check in', 'register upon arrival', 'làm thủ tục nhận phòng / lên bay', 'hospitality_travel', [3, 4, 7], 9, 'E8.1'],
  ['check out', 'settle the bill and leave the hotel', 'làm thủ tục trả phòng', 'hospitality_travel', [3, 7], 9, 'E8.1'],
  ['concierge', 'front-desk guest assistant', 'nhân viên hỗ trợ thông tin khách sạn', 'hospitality_travel', [3, 7], 8, 'E6.1'],
  ['catering', 'food and beverage service for events', 'dịch vụ cung cấp tiệc tận nơi', 'hospitality_travel', [3, 4, 7], 9, 'E8.1'],
  ['entree', 'main course / primary dish', 'món chính trong thực đơn', 'hospitality_travel', [3, 7], 8, 'E8.1'],
  ['dietary restrictions', 'food allergies or special meal needs', 'yêu cầu ăn kiêng / dị ứng thực phẩm', 'hospitality_travel', [3, 7], 9, 'E8.1'],
  ['locally sourced', 'grown or produced nearby', 'nguyên liệu nhập từ địa phương', 'hospitality_travel', [4, 7], 8, 'E8.1'],
  ['scenic view', 'picturesque overlook / panoramic vista', 'tầm nhìn phong cảnh đẹp', 'hospitality_travel', [4, 7], 8, 'E8.1'],
  ['guided tour', 'led sightseeing excursion', 'chuyến tham quan có hướng dẫn viên', 'hospitality_travel', [3, 4, 7], 9, 'E8.1'],
  ['admission fee', 'entry ticket price / entrance charge', 'phí vào cổng tham quan', 'hospitality_travel', [4, 7], 9, 'E8.1'],
  ['exhibit', 'museum display / art showcase', 'triển lãm, hiện vật trưng bày', 'hospitality_travel', [4, 7], 9, 'E8.1'],
  ['commute', 'daily travel to and from work', 'việc đi lại hằng ngày đi làm', 'hospitality_travel', [3, 7], 9, 'E8.1'],
  ['public transit', 'buses, subways, and trains', 'phương tiện giao thông công cộng', 'hospitality_travel', [4, 7], 9, 'E8.1'],
  ['detour', 'alternate route / road diversion', 'đường vòng tránh tắc/thi công', 'hospitality_travel', [4, 7], 8, 'E6.2'],
  ['congestion', 'heavy traffic / road bottleneck', 'tình trạng ùn tắc giao thông', 'hospitality_travel', [4, 7], 8, 'E8.1'],
  ['parking validation', 'stamped ticket for free or discounted parking', 'đóng dấu miễn/giảm phí gửi xe', 'hospitality_travel', [3, 7], 8, 'E8.1'],
  ['luggage', 'baggage / suitcases', 'hành lý mang theo', 'hospitality_travel', [1, 3, 4, 7], 9, 'E8.1'],
  ['carry-on bag', 'cabin baggage / small overhead bag', 'hành lý xách tay lên máy bay', 'hospitality_travel', [3, 4, 7], 8, 'E8.1'],
  ['nonstop flight', 'direct flight without connections', 'chuyến bay thẳng không quá cảnh', 'hospitality_travel', [3, 7], 8, 'E8.1'],
  ['round-trip ticket', 'return ticket for both ways', 'vé khứ hồi', 'hospitality_travel', [3, 7], 8, 'E8.1'],
  ['refund policy', 'rules for canceling and getting money back', 'chính sách hoàn tiền khi hủy', 'hospitality_travel', [7], 8, 'E8.1'],
  ['housekeeping', 'room cleaning service', 'bộ phận dọn phòng khách sạn', 'hospitality_travel', [3, 7], 8, 'E8.1'],
  ['banquet hall', 'event ballroom / reception room', 'sảnh tiệc lớn', 'hospitality_travel', [3, 7], 8, 'E8.1'],
  ['complimentary breakfast', 'free morning meal included', 'bữa sáng miễn phí kèm phòng', 'hospitality_travel', [4, 7], 9, 'E8.1'],
  ['season pass', 'unlimited entry membership for a season', 'thẻ vào cửa trọn mùa', 'hospitality_travel', [4, 7], 8, 'E8.1'],
  ['inclement weather', 'severe storm / bad weather conditions', 'thời tiết xấu, mưa bão', 'hospitality_travel', [4, 7], 9, 'E6.2'],
  ['renovate a hotel', 'remodel / refurbish guest rooms', 'cải tạo, tân trang khách sạn', 'hospitality_travel', [4, 7], 9, 'E8.1'],
  ['downtown', 'city center / central business district', 'khu trung tâm thành phố', 'hospitality_travel', [3, 4, 7], 9, 'E8.1'],
  ['within walking distance', 'nearby / just a short stroll away', 'ở rất gần, có thể đi bộ tới', 'hospitality_travel', [3, 7], 9, 'E8.1'],

  // === 7. TECH & FACILITIES (35) ===
  ['upgrade software', 'install a newer version / update the program', 'nâng cấp phần mềm lên bản mới', 'tech_facilities', [3, 4, 7], 10, 'E8.1'],
  ['technical glitch', 'software bug / minor system error', 'lỗi kỹ thuật hệ thống', 'tech_facilities', [3, 4, 7], 9, 'E8.1'],
  ['power outage', 'blackout / loss of electricity', 'sự cố mất điện', 'tech_facilities', [3, 4, 7], 9, 'E6.2'],
  ['network downtime', 'temporary internet or server interruption', 'thời gian gián đoạn mạng/máy chủ', 'tech_facilities', [4, 7], 9, 'E8.1'],
  ['back up files', 'save duplicate copies of data', 'sao lưu dữ liệu dự phòng', 'tech_facilities', [3, 7], 9, 'E8.1'],
  ['compatible with', 'able to work smoothly with', 'tương thích với thiết bị/hệ thống', 'tech_facilities', [3, 7], 9, 'E8.1'],
  ['troubleshoot', 'diagnose and solve technical issues', 'chẩn đoán và khắc phục sự cố', 'tech_facilities', [3, 4, 7], 9, 'E8.1'],
  ['install', 'set up / put into place', 'lắp đặt, cài đặt', 'tech_facilities', [3, 4, 7], 9, 'E8.1'],
  ['renovate', 'remodel / refurbish / modernize', 'cải tạo, tu sửa công trình', 'tech_facilities', [3, 4, 7], 10, 'E8.1'],
  ['construction', 'building work / structural project', 'công trình xây dựng', 'tech_facilities', [3, 4, 7], 9, 'E8.1'],
  ['premises', 'building and surrounding grounds / facility', 'khuôn viên, cơ sở tòa nhà', 'tech_facilities', [4, 7], 9, 'E8.1'],
  ['adjacent to', 'next to / right beside', 'nằm ngay liền kề bên cạnh', 'tech_facilities', [3, 4, 7], 10, 'E8.1'],
  ['access badge', 'security ID card / electronic keycard', 'thẻ từ ra vào tòa nhà', 'tech_facilities', [3, 4, 7], 9, 'E8.1'],
  ['restricted area', 'authorized personnel only zone', 'khu vực hạn chế ra vào', 'tech_facilities', [4, 7], 9, 'E8.1'],
  ['energy-efficient', 'consuming less electricity / power-saving', 'tiết kiệm năng lượng', 'tech_facilities', [4, 7], 9, 'E8.1'],
  ['automated', 'computer-controlled / self-operating', 'tự động hóa', 'tech_facilities', [4, 7], 8, 'E8.1'],
  ['wireless', 'cordless / Wi-Fi enabled', 'không dây', 'tech_facilities', [3, 7], 8, 'E8.1'],
  ['mobile app', 'smartphone application', 'ứng dụng di động', 'tech_facilities', [3, 4, 7], 9, 'E8.1'],
  ['online portal', 'web platform / digital dashboard', 'cổng thông tin trực tuyến', 'tech_facilities', [3, 4, 7], 9, 'E8.1'],
  ['cybersecurity', 'digital data protection / network safety', 'an ninh mạng, bảo mật dữ liệu', 'tech_facilities', [4, 7], 8, 'E8.1'],
  ['encrypt', 'secure data with coding', 'mã hóa dữ liệu bảo mật', 'tech_facilities', [7], 8, 'E8.1'],
  ['credentials (IT)', 'login username and password', 'thông tin đăng nhập hệ thống', 'tech_facilities', [3, 7], 8, 'E8.5'],
  ['obsolete', 'outdated / no longer in use', 'lỗi thời, không còn sử dụng', 'tech_facilities', [4, 7], 9, 'E8.1'],
  ['prototype', 'early test model / sample version', 'nguyên mẫu thử nghiệm', 'tech_facilities', [3, 4, 7], 9, 'E8.1'],
  ['blueprint', 'architectural plan / technical design', 'bản vẽ thiết kế kỹ thuật', 'tech_facilities', [3, 7], 8, 'E8.1'],
  ['ventilation', 'air circulation / HVAC airflow', 'hệ thống thông gió', 'tech_facilities', [4, 7], 8, 'E8.1'],
  ['spacious', 'roomy / offering plenty of space', 'rộng rãi, thoáng đãng', 'tech_facilities', [4, 7], 8, 'E8.1'],
  ['wheelchair accessible', 'equipped with ramps and elevators', 'có lối đi thuận tiện cho xe lăn', 'tech_facilities', [4, 7], 8, 'E8.1'],
  ['demolish', 'tear down an old structure', 'phá dỡ công trình cũ', 'tech_facilities', [7], 7, 'E8.1'],
  ['inspect wiring', 'check electrical cables', 'kiểm tra hệ thống dây điện', 'tech_facilities', [3, 7], 8, 'E8.1'],
  ['cloud storage', 'remote online file hosting', 'lưu trữ đám mây trực tuyến', 'tech_facilities', [4, 7], 8, 'E8.1'],
  ['patch an issue', 'release a quick software fix', 'vá lỗi phần mềm', 'tech_facilities', [3, 7], 8, 'E8.1'],
  ['projector', 'presentation display device', 'máy chiếu thuyết trình', 'tech_facilities', [3, 7], 8, 'E8.1'],
  ['conference call', 'group telephone or video meeting', 'cuộc họp trực tuyến qua điện thoại/video', 'tech_facilities', [3, 7], 9, 'E8.1'],
  ['paperless', 'entirely digital / without printed documents', 'không dùng giấy tờ, số hóa hoàn toàn', 'tech_facilities', [4, 7], 8, 'E8.1'],

  // === 8. LEGAL & POLICY (35) ===
  ['mandatory', 'required / compulsory / obligatory', 'bắt buộc phải thực hiện', 'legal_policy', [3, 4, 7], 10, 'E8.1'],
  ['optional', 'voluntary / not required', 'tự chọn, không bắt buộc', 'legal_policy', [3, 4, 7], 9, 'E8.1'],
  ['prohibited', 'forbidden / strictly not allowed / banned', 'bị nghiêm cấm', 'legal_policy', [4, 7], 10, 'E8.1'],
  ['comply with', 'adhere to / follow regulations / abide by', 'tuân thủ đúng quy định', 'legal_policy', [4, 5, 7], 10, 'E8.1'],
  ['violate a policy', 'break a rule / fail to comply', 'vi phạm quy định', 'legal_policy', [7], 9, 'E8.1'],
  ['confidential', 'classified / strictly private / sensitive', 'bảo mật, tuyệt mật', 'legal_policy', [3, 4, 7], 10, 'E8.1'],
  ['disclose', 'reveal / share officially', 'tiết lộ, công bố thông tin', 'legal_policy', [7], 9, 'E8.1'],
  ['eligible for', 'qualified to receive / entitled to', 'đủ điều kiện hưởng quyền lợi', 'legal_policy', [4, 5, 7], 10, 'E8.1'],
  ['exempt from', 'excused from / not subject to', 'được miễn trừ nghĩa vụ/phí', 'legal_policy', [7], 9, 'E8.1'],
  ['valid until', 'in effect through / expires on', 'có hiệu lực đến hết ngày', 'legal_policy', [4, 7], 9, 'E8.1'],
  ['expired', 'no longer valid / out of date', 'đã hết hạn sử dụng', 'legal_policy', [3, 7], 9, 'E8.1'],
  ['renew a contract', 'extend an agreement for another term', 'gia hạn hợp đồng', 'legal_policy', [3, 4, 7], 10, 'E8.1'],
  ['terminate a contract', 'end an agreement / cancel a lease', 'chấm dứt hợp đồng', 'legal_policy', [7], 9, 'E8.1'],
  ['amend a policy', 'revise / modify official rules', 'sửa đổi, bổ sung chính sách', 'legal_policy', [4, 7], 9, 'E8.1'],
  ['implement a rule', 'put a policy into effect / enforce', 'triển khai áp dụng quy định', 'legal_policy', [4, 7], 9, 'E8.1'],
  ['binding agreement', 'legally enforceable contract', 'thỏa thuận có ràng buộc pháp lý', 'legal_policy', [7], 8, 'E8.5'],
  ['clause', 'specific section of a contract / stipulation', 'điều khoản trong hợp đồng', 'legal_policy', [7], 8, 'E8.1'],
  ['consent', 'formal permission / written approval', 'sự chấp thuận chính thức', 'legal_policy', [7], 9, 'E8.1'],
  ['liable for', 'legally responsible for damages', 'chịu trách nhiệm pháp lý về', 'legal_policy', [7], 8, 'E8.1'],
  ['permit', 'official license / written authorization', 'giấy phép hoạt động', 'legal_policy', [3, 4, 7], 9, 'E8.1'],
  ['ordinance', 'local municipal law / city regulation', 'sắc lệnh, quy định địa phương', 'legal_policy', [7], 8, 'E8.5'],
  ['dispute', 'formal disagreement / legal conflict', 'tranh chấp, bất đồng', 'legal_policy', [7], 8, 'E8.1'],
  ['resolve an issue', 'settle a problem / find a solution', 'giải quyết dứt điểm vấn đề', 'legal_policy', [3, 4, 7], 9, 'E8.1'],
  ['penalty', 'fine / late fee / disciplinary charge', 'khoản tiền phạt', 'legal_policy', [4, 7], 9, 'E8.1'],
  ['guidelines', 'official instructions / standard procedures', 'hướng dẫn, quy chuẩn chung', 'legal_policy', [4, 7], 9, 'E8.1'],
  ['protocol', 'established safety or operational procedure', 'quy trình chuẩn bắt buộc', 'legal_policy', [4, 7], 8, 'E8.1'],
  ['verify identity', 'confirm who someone is with ID', 'xác minh danh tính', 'legal_policy', [3, 7], 9, 'E8.1'],
  ['nondisclosure agreement', 'confidentiality contract (NDA)', 'thỏa thuận bảo mật thông tin', 'legal_policy', [7], 8, 'E8.1'],
  ['intellectual property', 'patents, copyrights, and trademarks', 'tài sản sở hữu trí tuệ', 'legal_policy', [7], 8, 'E8.5'],
  ['lease', 'rental agreement for property', 'hợp đồng thuê mặt bằng/văn phòng', 'legal_policy', [3, 7], 9, 'E8.1'],
  ['tenant', 'renter / occupant of a leased space', 'người thuê mặt bằng/căn hộ', 'legal_policy', [3, 7], 9, 'E8.1'],
  ['landlord', 'property owner / building manager', 'chủ sở hữu cho thuê mặt bằng', 'legal_policy', [3, 7], 8, 'E8.1'],
  ['subject to approval', 'requiring manager sign-off first', 'phải chờ cấp trên phê duyệt', 'legal_policy', [4, 7], 9, 'E8.1'],
  ['effective immediately', 'taking effect right away / starting today', 'có hiệu lực ngay lập tức', 'legal_policy', [4, 7], 9, 'E8.1'],
  ['on behalf of', 'representing someone or an organization', 'thay mặt, đại diện cho', 'legal_policy', [4, 7], 9, 'E8.1'],
];

// ---------------------------------------------------------------------------
// 2. CURATED WORKPLACE COLLOCATIONS + VIETNAMESE L1 TRANSFER ERRORS (320+ entries)
// Tuple format: [pattern, meaningVi, wrongViTransfer, context, trapCode, freqWeight]
// ---------------------------------------------------------------------------
const RAW_COLLOCATION_TUPLES = [
  // === 1. OFFICE & HR (42) ===
  ['meet a deadline', 'kịp hạn chót đã định', 'catch a deadline / keep a deadline', 'office_hr', 'E4.1', 10],
  ['miss a deadline', 'trễ hạn chót', 'lose a deadline / fail a deadline', 'office_hr', 'E4.1', 9],
  ['apply for a position', 'nộp đơn ứng tuyển vào vị trí', 'apply to a position / ask for a job', 'office_hr', 'E4.3', 10],
  ['submit a resume', 'nộp hồ sơ xin việc', 'give a resume / bring a resume', 'office_hr', 'E4.1', 9],
  ['conduct an interview', 'tiến hành phỏng vấn ứng viên', 'do an interview / make an interview', 'office_hr', 'E4.1', 10],
  ['offer a position', 'mời nhận việc chính thức', 'give a position / suggest a job', 'office_hr', 'E4.1', 9],
  ['turn down an offer', 'từ chối lời mời làm việc', 'refuse down an offer / close an offer', 'office_hr', 'E4.3', 9],
  ['take on responsibility', 'đảm nhận trọng trách mới', 'receive responsibility / bring responsibility', 'office_hr', 'E4.3', 9],
  ['carry out a task', 'thực hiện, triển khai nhiệm vụ', 'bring out a task / do out a task', 'office_hr', 'E4.3', 10],
  ['delegate tasks', 'phân công, ủy thác đầu việc', 'divide tasks to / share tasks to', 'office_hr', 'E4.1', 8],
  ['undergo training', 'trải qua khóa đào tạo', 'study a training / go a training', 'office_hr', 'E4.1', 9],
  ['attend a workshop', 'tham dự buổi hội thảo', 'join to a workshop / participate a workshop', 'office_hr', 'E4.4', 10],
  ['take a day off', 'xin nghỉ một ngày phép', 'make a day off / rest a day off', 'office_hr', 'E4.1', 9],
  ['request sick leave', 'xin nghỉ phép do ốm đau', 'ask sick leave / apply sick leave', 'office_hr', 'E4.1', 8],
  ['fill in for a colleague', 'làm thay đồng nghiệp vắng mặt', 'replace for a colleague / do instead a colleague', 'office_hr', 'E4.3', 9],
  ['step down from a role', 'rút lui, từ nhiệm chức vụ', 'go down from a role / leave down a role', 'office_hr', 'E4.3', 8],
  ['get promoted to', 'được thăng chức lên vị trí', 'get promoted into / up to position', 'office_hr', 'E4.3', 9],
  ['give two weeks notice', 'báo trước hai tuần trước khi nghỉ', 'inform two weeks notice / tell two weeks', 'office_hr', 'E4.1', 8],
  ['boost employee morale', 'nâng cao tinh thần nhân viên', 'push employee morale / lift morale up', 'office_hr', 'E4.1', 8],
  ['evaluate performance', 'đánh giá hiệu suất làm việc', 'grade performance / check performance', 'office_hr', 'E4.1', 9],
  ['gain hands-on experience', 'tích lũy kinh nghiệm thực tiễn', 'take hands-on experience / earn experience', 'office_hr', 'E4.1', 9],
  ['meet the qualifications', 'đáp ứng đủ tiêu chuẩn tuyển dụng', 'enough qualifications / fit qualifications', 'office_hr', 'E4.1', 9],
  ['work under pressure', 'làm việc dưới áp lực cao', 'work in pressure / work below pressure', 'office_hr', 'E4.3', 9],
  ['work overtime', 'làm thêm giờ, tăng ca', 'do overtime / make overtime', 'office_hr', 'E4.4', 9],
  ['earn a living', 'kiếm sống bằng nghề nghiệp', 'make a living salary / take a living', 'office_hr', 'E4.1', 8],
  ['draw up a roster', 'lập bảng phân ca trực', 'write a roster / paint a roster', 'office_hr', 'E4.3', 8],
  ['clock in on time', 'chấm công vào ca đúng giờ', 'check time in / punch time on', 'office_hr', 'E4.3', 8],
  ['be in charge of', 'chịu trách nhiệm phụ trách mảng', 'be in charge for / take charge about', 'office_hr', 'E4.3', 10],
  ['report directly to', 'báo cáo trực tiếp cho cấp trên', 'report directly with / report to with', 'office_hr', 'E4.3', 9],
  ['collaborate closely with', 'phối hợp chặt chẽ với ai', 'collaborate closely to / cooperate to', 'office_hr', 'E4.3', 9],
  ['recruit qualified staff', 'tuyển dụng nhân sự đủ năng lực', 'hire quality staff / collect qualified staff', 'office_hr', 'E4.1', 8],
  ['retain top talent', 'giữ chân nhân tài chủ chốt', 'keep top talent / hold top talent', 'office_hr', 'E4.1', 8],
  ['foster a positive culture', 'xây dựng văn hóa công ty tích cực', 'grow a positive culture / raise culture', 'office_hr', 'E4.5', 8],
  ['bridge the skill gap', 'thu hẹp khoảng cách kỹ năng', 'close the skill distance / fix skill gap', 'office_hr', 'E4.5', 7],
  ['provide constructive feedback', 'đưa ra góp ý mang tính xây dựng', 'give building feedback / say feedback', 'office_hr', 'E4.1', 8],
  ['address staff concerns', 'giải quyết các băn khoăn của nhân viên', 'talk staff concerns / answer concerns', 'office_hr', 'E4.1', 9],
  ['be eligible for benefits', 'đủ điều kiện hưởng phúc lợi', 'be eligible to benefits / qualified of benefits', 'office_hr', 'E4.3', 10],
  ['take initiative', 'chủ động đề xuất và làm việc', 'make initiative / do initiative', 'office_hr', 'E4.1', 8],
  ['excel in a field', 'xuất sắc trong một lĩnh vực', 'good in a field / excel at with', 'office_hr', 'E4.3', 8],
  ['specialize in', 'chuyên sâu về lĩnh vực nào', 'specialize on / specialize at', 'office_hr', 'E4.3', 9],
  ['personnel vs personal', 'nhân sự (personnel) ≠ cá nhân (personal)', 'dùng nhầm personal department thay vì personnel', 'office_hr', 'E4.2', 10],
  ['raise vs rise', 'raise + tân ngữ (tăng lương) ≠ rise tự tăng', 'dùng nhầm rise prices thay vì raise prices', 'office_hr', 'E4.2', 10],

  // === 2. MEETINGS & EVENTS (42) ===
  ['hold a meeting', 'tổ chức một cuộc họp', 'open a meeting / do a meeting', 'events_schedule', 'E4.1', 10],
  ['chair a meeting', 'chủ trì điều hành cuộc họp', 'sit a meeting / head a meeting', 'events_schedule', 'E4.1', 9],
  ['take minutes', 'ghi chép biên bản cuộc họp', 'write minutes / note minutes', 'events_schedule', 'E4.4', 9],
  ['schedule an appointment', 'đặt lịch hẹn trước', 'put an appointment / order an appointment', 'events_schedule', 'E4.1', 10],
  ['reschedule a meeting', 'dời lịch cuộc họp sang giờ khác', 'change schedule a meeting / move time meeting', 'events_schedule', 'E4.1', 9],
  ['call off an event', 'hủy bỏ sự kiện đã lên lịch', 'cancel off an event / stop off an event', 'events_schedule', 'E4.3', 9],
  ['put off a conference', 'hoãn hội nghị lại sau', 'delay off a conference / leave off conference', 'events_schedule', 'E4.3', 9],
  ['deliver a keynote speech', 'trình bày bài diễn văn chính', 'speak a keynote speech / say a speech', 'events_schedule', 'E4.1', 9],
  ['give a presentation', 'thuyết trình trước đám đông', 'do a presentation / show a presentation', 'events_schedule', 'E4.1', 10],
  ['reach a consensus', 'đạt được sự đồng thuận chung', 'get a consensus / arrive a consensus', 'events_schedule', 'E4.1', 9],
  ['reach an agreement', 'đạt được thỏa thuận giữa hai bên', 'come an agreement / touch an agreement', 'events_schedule', 'E4.1', 10],
  ['bring up a topic', 'nêu ra một chủ đề để thảo luận', 'take up a topic / say up a topic', 'events_schedule', 'E4.3', 9],
  ['follow up on a request', 'theo sát, phản hồi tiếp yêu cầu', 'follow up a request / follow with a request', 'events_schedule', 'E4.3', 10],
  ['wrap up a session', 'tổng kết, khép lại buổi họp', 'close up a session / finish up session', 'events_schedule', 'E4.3', 8],
  ['draw up an agenda', 'soạn thảo chương trình nghị sự', 'draw an agenda / write agenda up', 'events_schedule', 'E4.3', 8],
  ['stick to the schedule', 'bám sát đúng lịch trình đề ra', 'follow to the schedule / keep on schedule', 'events_schedule', 'E4.3', 9],
  ['fall behind schedule', 'bị chậm trễ so với tiến độ', 'go behind schedule / drop behind schedule', 'events_schedule', 'E4.1', 9],
  ['stay ahead of schedule', 'duy trì tiến độ sớm hơn kế hoạch', 'keep before schedule / stay front schedule', 'events_schedule', 'E4.1', 8],
  ['confirm attendance', 'xác nhận sẽ tham dự sự kiện', 'sure attendance / check attendance', 'events_schedule', 'E4.1', 9],
  ['send out invitations', 'gửi thiệp mời hàng loạt', 'give out invitations / bring invitations', 'events_schedule', 'E4.3', 8],
  ['host a seminar', 'đăng cai tổ chức buổi chuyên đề', 'open a seminar / make a seminar', 'events_schedule', 'E4.1', 9],
  ['set a date', 'chốt ngày tổ chức sự kiện', 'put a date / decide date', 'events_schedule', 'E4.1', 8],
  ['book a conference room', 'đặt trước phòng họp', 'order a conference room / buy a room', 'events_schedule', 'E4.4', 10],
  ['run out of time', 'hết sạch thời gian', 'finish out of time / end of time', 'events_schedule', 'E4.3', 9],
  ['make time for', 'thu xếp thời gian cho việc gì', 'do time for / create time for', 'events_schedule', 'E4.1', 8],
  ['save time', 'tiết kiệm thời gian', 'keep time / economy time', 'events_schedule', 'E4.1', 8],
  ['in a timely manner', 'một cách kịp thời, đúng lúc', 'in a timely way / by timely manner', 'events_schedule', 'E4.5', 10],
  ['at your earliest convenience', 'ngay khi thuận tiện sớm nhất', 'at your soonest convenience / in earliest time', 'events_schedule', 'E4.5', 10],
  ['prior to the deadline', 'trước thời hạn chót', 'prior than the deadline / before to deadline', 'events_schedule', 'E4.5', 10],
  ['on short notice', 'báo gấp trong thời gian ngắn', 'in short notice / by short notice', 'events_schedule', 'E4.3', 9],
  ['in advance', 'trước thời hạn, đặt sớm', 'on advance / at advance', 'events_schedule', 'E4.3', 10],
  ['on time vs in time', 'đúng giờ lịch (on time) ≠ kịp lúc (in time)', 'nhầm in time khi nói tàu/họp bắt đầu đúng giờ', 'events_schedule', 'E4.2', 10],
  ['postpone until', 'hoãn lại cho tới ngày nào', 'postpone to / delay until to', 'events_schedule', 'E4.3', 9],
  ['arrive at the venue', 'đến địa điểm tổ chức', 'arrive to the venue / come at the venue', 'events_schedule', 'E4.3', 9],
  ['participate in a conference', 'tham gia vào hội nghị', 'participate a conference / join in to', 'events_schedule', 'E4.3', 10],
  ['register for an event', 'đăng ký tham dự sự kiện', 'register to an event / sign for an event', 'events_schedule', 'E4.3', 10],
  ['look forward to + V-ing', 'mong chờ điều gì (sau to là V-ing)', 'look forward to meet you (sai V-nguyên mẫu)', 'events_schedule', 'E4.3', 10],
  ['extend an invitation', 'trân trọng gửi lời mời', 'stretch an invitation / give an invitation', 'events_schedule', 'E4.5', 8],
  ['make an announcement', 'đưa ra thông báo chính thức', 'do an announcement / say an announcement', 'events_schedule', 'E4.1', 9],
  ['convene a committee', 'triệu tập cuộc họp ủy ban', 'call a committee together / gather committee', 'events_schedule', 'E4.5', 7],
  ['adjourn the meeting', 'kết thúc/tạm ngưng phiên họp', 'stop the meeting / close down meeting', 'events_schedule', 'E4.5', 7],
  ['beside vs besides', 'bên cạnh (beside) ≠ ngoài ra (besides)', 'nhầm beside khi muốn nói "ngoài ra còn có"', 'events_schedule', 'E4.2', 9],

  // === 3. FINANCE & BILLING (42) ===
  ['issue a refund', 'cấp khoản hoàn tiền cho khách', 'give a refund / make a refund', 'finance_billing', 'E4.1', 10],
  ['issue an invoice', 'xuất hóa đơn thanh toán', 'print an invoice / do an invoice', 'finance_billing', 'E4.1', 9],
  ['settle a bill', 'thanh toán dứt điểm hóa đơn', 'solve a bill / finish a bill', 'finance_billing', 'E4.1', 9],
  ['settle an account', 'tất toán tài khoản công nợ', 'close pay an account / solve account', 'finance_billing', 'E4.1', 8],
  ['allocate a budget', 'phân bổ ngân sách cho dự án', 'divide a budget / share a budget', 'finance_billing', 'E4.1', 10],
  ['cut overhead costs', 'cắt giảm chi phí vận hành', 'decrease overhead costs / drop costs', 'finance_billing', 'E4.1', 9],
  ['incur additional expenses', 'phát sinh thêm chi phí ngoài dự kiến', 'get additional expenses / happen expenses', 'finance_billing', 'E4.5', 9],
  ['reimburse someone for', 'hoàn trả tiền cho ai về khoản gì', 'reimburse someone about / pay back of', 'finance_billing', 'E4.3', 10],
  ['submit an expense report', 'nộp báo cáo quyết toán chi phí', 'give an expense report / hand expense report', 'finance_billing', 'E4.1', 9],
  ['waive a late fee', 'miễn trừ khoản phí trả chậm', 'cancel a late fee / delete a late fee', 'finance_billing', 'E4.1', 9],
  ['charge a fee for', 'thu một khoản phí cho dịch vụ', 'take a fee for / ask a fee for', 'finance_billing', 'E4.3', 9],
  ['pay in full', 'thanh toán đầy đủ 100% một lần', 'pay full / pay by full', 'finance_billing', 'E4.3', 9],
  ['pay in installments', 'thanh toán theo hình thức trả góp', 'pay by installments / pay on parts', 'finance_billing', 'E4.3', 9],
  ['make a deposit', 'đặt cọc một khoản tiền trước', 'do a deposit / put a deposit', 'finance_billing', 'E4.1', 9],
  ['make a payment', 'thực hiện thanh toán', 'do a payment / give a payment', 'finance_billing', 'E4.1', 10],
  ['process a transaction', 'xử lý giao dịch thanh toán', 'run a transaction / do a transaction', 'finance_billing', 'E4.1', 9],
  ['generate revenue', 'tạo ra doanh thu cho công ty', 'make revenue / produce revenue', 'finance_billing', 'E4.1', 9],
  ['maximize profits', 'tối đa hóa lợi nhuận', 'highest profits / up profits', 'finance_billing', 'E4.1', 8],
  ['suffer a financial loss', 'gánh chịu thua lỗ tài chính', 'get a financial loss / meet a loss', 'finance_billing', 'E4.1', 8],
  ['break even', 'hòa vốn (doanh thu bằng chi phí)', 'equal money / balance capital', 'finance_billing', 'E4.4', 8],
  ['stay within budget', 'chi tiêu nằm trong hạn mức ngân sách', 'keep inside budget / stay in budget', 'finance_billing', 'E4.3', 9],
  ['go over budget', 'chi tiêu vượt quá ngân sách', 'go above budget / exceed over budget', 'finance_billing', 'E4.3', 9],
  ['request a price quote', 'yêu cầu gửi bảng báo giá', 'ask a price quote / tell a quote', 'finance_billing', 'E4.1', 9],
  ['negotiate a better rate', 'đàm phán mức giá/lãi suất tốt hơn', 'discuss a better rate / bargain rate', 'finance_billing', 'E4.1', 9],
  ['secure funding', 'huy động được nguồn vốn tài trợ', 'safe funding / catch funding', 'finance_billing', 'E4.1', 9],
  ['conduct a financial audit', 'tiến hành kiểm toán tài chính', 'do a financial audit / make an audit', 'finance_billing', 'E4.1', 9],
  ['file a tax return', 'nộp tờ khai quyết toán thuế', 'submit tax paper / send tax return', 'finance_billing', 'E4.1', 8],
  ['deduct from salary', 'khấu trừ trực tiếp từ tiền lương', 'minus from salary / subtract of salary', 'finance_billing', 'E4.3', 8],
  ['open a corporate account', 'mở tài khoản doanh nghiệp', 'create a corporate account / start account', 'finance_billing', 'E4.1', 8],
  ['transfer funds', 'chuyển tiền giữa các tài khoản', 'move funds / send money funds', 'finance_billing', 'E4.1', 9],
  ['balance the books', 'cân đối sổ sách kế toán', 'equal the books / fix the books', 'finance_billing', 'E4.4', 7],
  ['economic vs economical', 'thuộc kinh tế (economic) ≠ tiết kiệm (economical)', 'dùng nhầm economic car thay vì economical car', 'finance_billing', 'E4.2', 10],
  ['complimentary vs complementary', 'miễn phí (complimentary) ≠ bổ sung (complementary)', 'nhầm complementary breakfast (sai chính tả)', 'finance_billing', 'E4.2', 10],
  ['borrow vs lend', 'mượn từ ai (borrow from) ≠ cho ai mượn (lend to)', 'dùng nhầm borrow me money thay vì lend me', 'finance_billing', 'E4.2', 10],
  ['cost vs worth', 'tốn bao nhiêu (cost) ≠ đáng giá (be worth)', 'dùng nhầm it worths $50 thay vì it is worth $50', 'finance_billing', 'E4.2', 9],
  ['at no extra charge', 'không thu thêm bất kỳ phụ phí nào', 'in no extra charge / with no extra cost fee', 'finance_billing', 'E4.5', 9],
  ['free of charge', 'hoàn toàn miễn phí', 'free of cost / free by charge', 'finance_billing', 'E4.5', 10],
  ['on a tight budget', 'với ngân sách eo hẹp', 'in a tight budget / with small budget', 'finance_billing', 'E4.3', 8],
  ['account for', 'chiếm tỷ lệ / giải trình cho khoản nào', 'account of / explain for', 'finance_billing', 'E4.3', 9],
  ['invest heavily in', 'đầu tư mạnh tay vào mảng nào', 'invest heavily into / invest strong on', 'finance_billing', 'E4.3', 9],
  ['subject to a surcharge', 'có thể chịu thêm khoản phụ phí', 'subject for a surcharge / under surcharge', 'finance_billing', 'E4.5', 8],
  ['receipt vs recipe', 'biên lai (receipt) ≠ công thức nấu ăn (recipe)', 'nhầm recipe khi nói hóa đơn thanh toán', 'finance_billing', 'E4.2', 9],

  // === 4. OPERATIONS & LOGISTICS (42) ===
  ['place an order', 'đặt một đơn hàng', 'put an order / make an order', 'operations_logistics', 'E4.1', 10],
  ['fulfill an order', 'hoàn tất đóng gói và giao đơn hàng', 'finish an order / complete do an order', 'operations_logistics', 'E4.1', 9],
  ['cancel an order', 'hủy đơn hàng đã đặt', 'delete an order / stop an order', 'operations_logistics', 'E4.1', 9],
  ['track a shipment', 'theo dõi lộ trình kiện hàng', 'follow a shipment / watch a shipment', 'operations_logistics', 'E4.1', 9],
  ['expedite delivery', 'đẩy nhanh tốc độ giao hàng', 'fast delivery / hurry delivery', 'operations_logistics', 'E4.1', 9],
  ['run out of stock', 'bị hết sạch hàng tồn kho', 'finish out of stock / lose stock', 'operations_logistics', 'E4.3', 10],
  ['replenish inventory', 'nhập bổ sung hàng vào kho', 'refill stock up / add inventory', 'operations_logistics', 'E4.1', 9],
  ['take inventory', 'kiểm kê số lượng hàng tồn kho', 'do inventory / count inventory check', 'operations_logistics', 'E4.4', 8],
  ['conduct a quality check', 'tiến hành kiểm tra chất lượng', 'do a quality check / make quality check', 'operations_logistics', 'E4.1', 9],
  ['meet safety standards', 'đáp ứng các tiêu chuẩn an toàn', 'pass safety standards / enough safety standards', 'operations_logistics', 'E4.1', 10],
  ['perform routine maintenance', 'thực hiện bảo trì định kỳ', 'do routine maintenance / make maintenance', 'operations_logistics', 'E4.1', 10],
  ['schedule repairs', 'lên lịch sửa chữa thiết bị', 'book repairs / put repairs', 'operations_logistics', 'E4.1', 8],
  ['replace faulty parts', 'thay thế linh kiện bị lỗi', 'change faulty parts / swap broken parts', 'operations_logistics', 'E4.1', 9],
  ['issue a product recall', 'ra thông báo thu hồi sản phẩm lỗi', 'do a product recall / call back product', 'operations_logistics', 'E4.1', 8],
  ['streamline operations', 'tinh giản tối ưu quy trình vận hành', 'smooth operations / easy operations', 'operations_logistics', 'E4.1', 9],
  ['halt production', 'tạm dừng dây chuyền sản xuất', 'stop off production / pause line', 'operations_logistics', 'E4.1', 8],
  ['boost manufacturing output', 'tăng sản lượng sản xuất nhà máy', 'up manufacturing output / push output', 'operations_logistics', 'E4.1', 8],
  ['source raw materials', 'tìm nguồn cung ứng nguyên vật liệu', 'find raw materials / buy base materials', 'operations_logistics', 'E4.1', 8],
  ['negotiate with suppliers', 'đàm phán điều kiện với nhà cung cấp', 'negotiate to suppliers / talk suppliers', 'operations_logistics', 'E4.3', 9],
  ['sign a supply contract', 'ký kết hợp đồng cung ứng hàng', 'write a supply contract / do contract', 'operations_logistics', 'E4.1', 8],
  ['deliver on schedule', 'giao hàng đúng lịch hẹn', 'deliver in schedule / ship on plan', 'operations_logistics', 'E4.3', 9],
  ['experience a delay', 'gặp phải sự chậm trễ giao hàng', 'meet a delay / happen a delay', 'operations_logistics', 'E4.1', 9],
  ['handle with care', 'xử lý vận chuyển cẩn thận (hàng dễ vỡ)', 'hold with care / bring carefully', 'operations_logistics', 'E4.4', 9],
  ['be out of order', 'đang bị hỏng không dùng được', 'be out of work / be broken order', 'operations_logistics', 'E4.4', 10],
  ['break down unexpectedly', 'đột ngột hỏng hóc giữa chừng', 'stop down / crash down', 'operations_logistics', 'E4.3', 9],
  ['wear out over time', 'bị hao mòn theo thời gian sử dụng', 'old out / use out', 'operations_logistics', 'E4.3', 8],
  ['sort out a logistics issue', 'giải quyết ổn thỏa trục trặc vận chuyển', 'fix out an issue / clean out issue', 'operations_logistics', 'E4.3', 8],
  ['clear customs', 'hoàn tất thủ tục thông quan', 'pass customs / clean customs', 'operations_logistics', 'E4.4', 8],
  ['ship in bulk', 'vận chuyển hàng số lượng lớn', 'ship by bulk / ship on bulk', 'operations_logistics', 'E4.3', 8],
  ['store in a dry place', 'bảo quản hàng ở nơi khô ráo', 'keep at dry place / put dry place', 'operations_logistics', 'E4.3', 8],
  ['under warranty', 'vẫn đang trong thời hạn bảo hành', 'in warranty / during guarantee', 'operations_logistics', 'E4.3', 10],
  ['in transit', 'đang trên đường vận chuyển tới nơi', 'on transit / during transit', 'operations_logistics', 'E4.3', 9],
  ['on backorder', 'tạm hết hàng đang chờ nhập thêm', 'in backorder / at backorder', 'operations_logistics', 'E4.3', 9],
  ['stationery vs stationary', 'văn phòng phẩm (stationery) ≠ đứng yên (stationary)', 'nhầm stationary supplies khi đặt giấy bút', 'operations_logistics', 'E4.2', 10],
  ['damage vs damages', 'hư hại (damage không đếm được) ≠ tiền bồi thường (damages)', 'dùng nhầm many damages khi nói hàng bị hỏng', 'operations_logistics', 'E4.2', 9],
  ['equipment (uncountable)', 'thiết bị (không thêm -s, không dùng a)', 'dùng nhầm new equipments hoặc an equipment', 'operations_logistics', 'E4.2', 10],
  ['inspect thoroughly', 'kiểm tra kỹ lưỡng toàn diện', 'check deeply / look thoroughly', 'operations_logistics', 'E4.1', 8],
  ['dispose of waste', 'xử lý, thải bỏ rác công nghiệp', 'dispose waste / throw of waste', 'operations_logistics', 'E4.3', 9],
  ['comply with safety codes', 'tuân thủ quy chuẩn an toàn lao động', 'comply to safety codes / follow with codes', 'operations_logistics', 'E4.3', 9],
  ['allocate warehouse space', 'phân bổ diện tích lưu kho', 'divide warehouse space / give space', 'operations_logistics', 'E4.1', 8],
  ['operate at full capacity', 'vận hành hết công suất tối đa', 'work in full capacity / run on capacity', 'operations_logistics', 'E4.3', 9],
  ['minimize downtime', 'giảm thiểu thời gian máy ngừng chạy', 'small downtime / reduce stop time', 'operations_logistics', 'E4.1', 8],

  // === 5. MARKETING & SALES (40) ===
  ['launch a campaign', 'khởi động chiến dịch quảng bá', 'open a campaign / start up campaign', 'marketing_sales', 'E4.1', 10],
  ['launch a new product', 'tung sản phẩm mới ra thị trường', 'release out a product / open a product', 'marketing_sales', 'E4.1', 10],
  ['conduct a survey', 'tiến hành khảo sát thị trường', 'do a survey / make a survey', 'marketing_sales', 'E4.1', 10],
  ['conduct market research', 'thực hiện nghiên cứu thị trường', 'make market research / do researches', 'marketing_sales', 'E4.1', 10],
  ['boost sales', 'thúc đẩy tăng trưởng doanh số', 'push sales / up sales', 'marketing_sales', 'E4.1', 9],
  ['attract new customers', 'thu hút thêm tệp khách hàng mới', 'pull new customers / get customers', 'marketing_sales', 'E4.1', 9],
  ['retain loyal clients', 'giữ chân khách hàng trung thành', 'hold loyal clients / keep clients stay', 'marketing_sales', 'E4.1', 9],
  ['build brand awareness', 'xây dựng độ nhận diện thương hiệu', 'make brand awareness / create brand know', 'marketing_sales', 'E4.1', 9],
  ['gain market share', 'gia tăng thị phần trên thị trường', 'take market share / win market part', 'marketing_sales', 'E4.1', 9],
  ['target a specific audience', 'nhắm tới nhóm khách hàng mục tiêu', 'aim a specific audience / point audience', 'marketing_sales', 'E4.1', 9],
  ['offer a steep discount', 'đưa ra mức giảm giá sâu', 'give a deep discount / make high discount', 'marketing_sales', 'E4.1', 9],
  ['redeem a voucher', 'sử dụng phiếu ưu đãi để đổi quà/giảm giá', 'change a voucher / use back voucher', 'marketing_sales', 'E4.1', 9],
  ['distribute flyers', 'phát tờ rơi quảng cáo', 'give flyers / share flyers', 'marketing_sales', 'E4.1', 8],
  ['run an advertisement', 'chạy mẩu quảng cáo trên truyền thông', 'open an advertisement / play an ad', 'marketing_sales', 'E4.4', 9],
  ['issue a press release', 'phát hành thông cáo báo chí', 'send a press paper / make press release', 'marketing_sales', 'E4.1', 9],
  ['gather customer feedback', 'thu thập ý kiến phản hồi khách hàng', 'take customer feedback / pick feedback', 'marketing_sales', 'E4.1', 9],
  ['file a complaint', 'gửi đơn khiếu nại chính thức', 'make a complaint letter / send complain', 'marketing_sales', 'E4.1', 10],
  ['resolve a customer complaint', 'giải quyết khiếu nại của khách hàng', 'answer a complaint / fix a complaint', 'marketing_sales', 'E4.1', 9],
  ['meet customer expectations', 'đáp ứng kỳ vọng của khách hàng', 'enough customer expectations / fit hopes', 'marketing_sales', 'E4.1', 9],
  ['exceed expectations', 'vượt xa mong đợi ban đầu', 'pass expectations / over expectations', 'marketing_sales', 'E4.1', 9],
  ['close a deal', 'chốt thành công thương vụ bán hàng', 'finish a deal / lock a deal', 'marketing_sales', 'E4.4', 9],
  ['pitch an idea', 'trình bày thuyết phục ý tưởng', 'throw an idea / sell speak an idea', 'marketing_sales', 'E4.4', 8],
  ['roll out a feature', 'triển khai tung ra tính năng mới', 'open out a feature / push out feature', 'marketing_sales', 'E4.3', 8],
  ['stand out from competitors', 'nổi bật vượt trội so với đối thủ', 'stand up from competitors / high than rivals', 'marketing_sales', 'E4.3', 9],
  ['appeal to young consumers', 'thu hút nhóm người tiêu dùng trẻ', 'attract to young consumers / appeal for', 'marketing_sales', 'E4.3', 9],
  ['cater to diverse tastes', 'phục vụ đáp ứng nhiều thị hiếu', 'serve to diverse tastes / cater for only', 'marketing_sales', 'E4.3', 8],
  ['keep up with trends', 'bắt kịp các xu hướng thị trường', 'follow up trends / catch up to trends', 'marketing_sales', 'E4.3', 9],
  ['phase out an old model', 'ngừng bán dần dòng sản phẩm cũ', 'stop out an old model / cut out model', 'marketing_sales', 'E4.3', 8],
  ['sell out quickly', 'bán cháy hàng rất nhanh', 'sold finish quickly / sell all out', 'marketing_sales', 'E4.3', 9],
  ['be in high demand', 'đang có nhu cầu mua rất cao', 'be on high demand / have high demand in', 'marketing_sales', 'E4.3', 9],
  ['on sale vs for sale', 'đang giảm giá (on sale) ≠ đang rao bán (for sale)', 'dùng nhầm for sale khi muốn nói hàng đang giảm giá', 'marketing_sales', 'E4.2', 10],
  ['customer vs custom', 'khách hàng (customer) ≠ phong tục/hải quan (custom)', 'nhầm custom service thay vì customer service', 'marketing_sales', 'E4.2', 9],
  ['affect vs effect', 'động từ tác động (affect) ≠ danh từ hiệu ứng (effect)', 'dùng nhầm effect sales thay vì affect sales', 'marketing_sales', 'E4.2', 10],
  ['publicity vs publication', 'sự chú ý truyền thông (publicity) ≠ ấn phẩm (publication)', 'nhầm publication khi nói chiến dịch PR', 'marketing_sales', 'E4.2', 8],
  ['take advantage of a deal', 'tận dụng chương trình ưu đãi', 'use advantage of a deal / make advantage', 'marketing_sales', 'E4.1', 9],
  ['sign up for a newsletter', 'đăng ký nhận bản tin khuyến mãi', 'register up a newsletter / sign in newsletter', 'marketing_sales', 'E4.3', 9],
  ['renew a subscription', 'gia hạn gói thuê bao định kỳ', 'extend new subscription / open again', 'marketing_sales', 'E4.1', 9],
  ['promote via social media', 'quảng bá thông qua mạng xã hội', 'promote by social media / advertise on via', 'marketing_sales', 'E4.3', 8],
  ['offer a money-back guarantee', 'cam kết hoàn tiền nếu không hài lòng', 'give return money promise / offer refund sure', 'marketing_sales', 'E4.1', 8],
  ['expand into overseas markets', 'mở rộng sang thị trường nước ngoài', 'expand to overseas / grow into abroad', 'marketing_sales', 'E4.3', 9],

  // === 6. HOSPITALITY & TRAVEL (38) ===
  ['make a reservation', 'đặt trước phòng khách sạn/bàn ăn', 'do a reservation / order a reservation', 'hospitality_travel', 'E4.1', 10],
  ['book a flight', 'đặt vé máy bay', 'order a flight / buy a flight seat', 'hospitality_travel', 'E4.4', 10],
  ['board a plane', 'lên máy bay tại cửa khởi hành', 'get up a plane / go on board to plane', 'hospitality_travel', 'E4.4', 9],
  ['check in at the front desk', 'làm thủ tục nhận phòng tại quầy lễ tân', 'check into front desk / sign in desk', 'hospitality_travel', 'E4.3', 9],
  ['check out by noon', 'làm thủ tục trả phòng trước 12 giờ trưa', 'check out until noon / leave out noon', 'hospitality_travel', 'E4.3', 9],
  ['confirm a booking', 'xác nhận lại lịch đặt chỗ', 'sure a booking / check true booking', 'hospitality_travel', 'E4.1', 9],
  ['cancel a reservation', 'hủy đặt phòng/đặt bàn', 'delete a reservation / stop booking', 'hospitality_travel', 'E4.1', 9],
  ['request a room upgrade', 'yêu cầu nâng hạng phòng ở', 'ask a room upgrade / order upgrade', 'hospitality_travel', 'E4.1', 8],
  ['arrange airport pickup', 'thu xếp xe đón tại sân bay', 'prepare airport car / order airport pick', 'hospitality_travel', 'E4.1', 8],
  ['provide shuttle service', 'cung cấp dịch vụ xe đưa đón', 'give shuttle service / do shuttle bus', 'hospitality_travel', 'E4.1', 9],
  ['go on a business trip', 'đi công tác xa', 'go a business trip / make a business trip', 'hospitality_travel', 'E4.3', 10],
  ['pack light', 'mang hành lý gọn nhẹ', 'pack lightly / bring small luggage', 'hospitality_travel', 'E4.4', 7],
  ['claim baggage', 'nhận lại hành lý ký gửi tại băng chuyền', 'take baggage / receive luggage back', 'hospitality_travel', 'E4.4', 8],
  ['miss a connecting flight', 'bị lỡ chuyến bay nối chuyến', 'lose a connecting flight / fail a flight', 'hospitality_travel', 'E4.1', 9],
  ['rebook a ticket', 'đặt lại vé cho chuyến bay khác', 'book again ticket / change new ticket', 'hospitality_travel', 'E4.1', 8],
  ['accommodate dietary needs', 'đáp ứng yêu cầu ăn kiêng đặc biệt', 'serve dietary needs / fit food needs', 'hospitality_travel', 'E4.1', 9],
  ['place a catering order', 'đặt tiệc phục vụ cho sự kiện', 'put a catering order / buy catering', 'hospitality_travel', 'E4.1', 8],
  ['serve fresh cuisine', 'phục vụ ẩm thực tươi ngon', 'give fresh cuisine / bring cuisine', 'hospitality_travel', 'E4.1', 8],
  ['leave a tip', 'để lại tiền thưởng cho nhân viên phục vụ', 'give a tip money / put a tip', 'hospitality_travel', 'E4.1', 8],
  ['validate a parking ticket', 'đóng dấu xác nhận miễn/giảm phí đỗ xe', 'stamp free parking / check parking ticket', 'hospitality_travel', 'E4.1', 8],
  ['take a guided tour', 'tham gia chuyến tham quan có hướng dẫn', 'do a guided tour / go a tour', 'hospitality_travel', 'E4.1', 9],
  ['purchase admission tickets', 'mua vé vào cổng tham quan', 'buy enter tickets / pay gate tickets', 'hospitality_travel', 'E4.1', 8],
  ['commute to work', 'đi lại hằng ngày đến nơi làm việc', 'commute for work / travel daily work', 'hospitality_travel', 'E4.3', 9],
  ['take public transit', 'sử dụng phương tiện giao thông công cộng', 'go public transit / ride public transit', 'hospitality_travel', 'E4.1', 9],
  ['get stuck in traffic', 'bị kẹt cứng trong dòng xe tắc đường', 'be stick in traffic / jam in traffic', 'hospitality_travel', 'E4.4', 9],
  ['take a detour', 'đi đường vòng tránh đoạn tắc/sửa', 'go a detour / make a detour', 'hospitality_travel', 'E4.1', 8],
  ['depart from Gate B4', 'khởi hành từ Cửa B4', 'depart at Gate B4 / leave at Gate B4', 'hospitality_travel', 'E4.3', 9],
  ['arrive on schedule', 'hạ cánh/đến nơi đúng lịch trình', 'arrive in schedule / reach on time plan', 'hospitality_travel', 'E4.3', 8],
  ['extend a hotel stay', 'gia hạn thêm ngày ở khách sạn', 'add a hotel stay / lengthen stay', 'hospitality_travel', 'E4.1', 8],
  ['travel vs trip', 'động từ/danh từ chung (travel) ≠ chuyến đi cụ thể (a trip)', 'dùng nhầm a business travel thay vì a business trip', 'hospitality_travel', 'E4.2', 10],
  ['luggage / baggage (uncountable)', 'hành lý (không thêm -s)', 'dùng nhầm two luggages thay vì two pieces of luggage', 'hospitality_travel', 'E4.2', 10],
  ['accommodation(s)', 'chỗ lưu trú (TOEIC Mỹ hay dùng accommodations)', 'nhầm với recommendation (lời giới thiệu)', 'hospitality_travel', 'E4.2', 9],
  ['within walking distance of', 'ở khoảng cách đi bộ tới được', 'in walking distance to / near walking', 'hospitality_travel', 'E4.3', 9],
  ['be fully booked', 'đã kín hết phòng/chỗ', 'be full book / be booked full', 'hospitality_travel', 'E4.4', 9],
  ['at full capacity', 'đạt sức chứa tối đa không nhận thêm', 'in full capacity / on max capacity', 'hospitality_travel', 'E4.3', 8],
  ['due to inclement weather', 'do điều kiện thời tiết xấu', 'because inclement weather / due of weather', 'hospitality_travel', 'E4.5', 9],
  ['check the itinerary', 'kiểm tra kỹ lịch trình chuyến đi', 'see the itinerary / watch itinerary', 'hospitality_travel', 'E4.1', 8],
  ['enjoy scenic views', 'ngắm nhìn khung cảnh tuyệt đẹp', 'see scenic views / watch nice views', 'hospitality_travel', 'E4.1', 7],

  // === 7. TECH & FACILITIES (38) ===
  ['install software updates', 'cài đặt các bản cập nhật phần mềm', 'setup software updates / put updates', 'tech_facilities', 'E4.1', 9],
  ['back up important data', 'sao lưu các dữ liệu quan trọng', 'save back data / copy up data', 'tech_facilities', 'E4.3', 10],
  ['log in to the portal', 'đăng nhập vào cổng thông tin trực tuyến', 'login the portal / enter into portal', 'tech_facilities', 'E4.3', 9],
  ['reset a password', 'đặt lại mật khẩu đăng nhập', 'change again password / renew password', 'tech_facilities', 'E4.1', 9],
  ['troubleshoot a glitch', 'chẩn đoán và sửa lỗi hệ thống', 'solve a glitch / repair a bug', 'tech_facilities', 'E4.1', 8],
  ['upgrade the network', 'nâng cấp hạ tầng mạng nội bộ', 'up the network / level up network', 'tech_facilities', 'E4.1', 9],
  ['be compatible with', 'tương thích hoạt động tốt với', 'be compatible to / match with', 'tech_facilities', 'E4.3', 10],
  ['experience a power outage', 'gặp sự cố mất điện đột xuất', 'happen a power outage / meet blackout', 'tech_facilities', 'E4.1', 9],
  ['undergo renovation', 'đang trong quá trình cải tạo tu sửa', 'do renovation / have a building fix', 'tech_facilities', 'E4.1', 10],
  ['carry out repairs', 'tiến hành công việc sửa chữa', 'do out repairs / bring repairs', 'tech_facilities', 'E4.3', 9],
  ['grant access to', 'cấp quyền truy cập vào hệ thống/phòng', 'give access for / allow access into', 'tech_facilities', 'E4.3', 9],
  ['restrict access to', 'hạn chế quyền ra vào khu vực', 'limit access for / ban access into', 'tech_facilities', 'E4.3', 9],
  ['swipe an ID badge', 'quẹt thẻ từ nhân viên để mở cửa', 'scan card badge / touch ID badge', 'tech_facilities', 'E4.4', 8],
  ['wear protective gear', 'mặc đồ bảo hộ lao động', 'put protective gear / use safety clothes', 'tech_facilities', 'E4.1', 8],
  ['attach a file to an email', 'đính kèm tệp tin vào thư điện tử', 'add a file in an email / stick a file', 'tech_facilities', 'E4.3', 9],
  ['download an attachment', 'tải tệp đính kèm về máy', 'take down an attachment / load attachment', 'tech_facilities', 'E4.1', 8],
  ['set up a projector', 'lắp đặt và kết nối máy chiếu', 'build up a projector / open projector', 'tech_facilities', 'E4.3', 8],
  ['shut down the server', 'tắt máy chủ để bảo trì', 'close down the server / turn off down', 'tech_facilities', 'E4.3', 9],
  ['reboot the system', 'khởi động lại toàn bộ hệ thống', 'open again the system / re-open system', 'tech_facilities', 'E4.1', 8],
  ['deploy a new platform', 'triển khai đưa nền tảng mới vào chạy', 'push a new platform / run out platform', 'tech_facilities', 'E4.5', 8],
  ['protect against cyber threats', 'bảo vệ hệ thống khỏi mối đe dọa mạng', 'protect from threats / defend to threats', 'tech_facilities', 'E4.3', 8],
  ['encrypt sensitive files', 'mã hóa các tệp dữ liệu nhạy cảm', 'code sensitive files / lock secret files', 'tech_facilities', 'E4.1', 8],
  ['save energy', 'tiết kiệm điện năng tiêu thụ', 'keep energy / economy electricity', 'tech_facilities', 'E4.1', 8],
  ['reduce carbon footprint', 'giảm lượng khí thải carbon', 'cut carbon foot / lower carbon print', 'tech_facilities', 'E4.5', 8],
  ['lease office space', 'thuê mặt bằng làm văn phòng', 'rent buy office space / borrow office', 'tech_facilities', 'E4.1', 9],
  ['relocate to a new facility', 'chuyển sang cơ sở mới rộng hơn', 'relocate in a facility / move to new', 'tech_facilities', 'E4.3', 9],
  ['inspect the premises', 'kiểm tra toàn bộ khuôn viên tòa nhà', 'check premises / look at building', 'tech_facilities', 'E4.1', 8],
  ['adjacent to the lobby', 'nằm ngay liền kề sảnh chính', 'adjacent with the lobby / next of lobby', 'tech_facilities', 'E4.3', 10],
  ['equipped with', 'được trang bị sẵn thiết bị gì', 'equipped by / furnished by', 'tech_facilities', 'E4.3', 10],
  ['out of service', 'ngừng phục vụ để bảo dưỡng', 'out of use / stop service', 'tech_facilities', 'E4.4', 9],
  ['under construction', 'đang trong giai đoạn thi công xây dựng', 'in construction / during building', 'tech_facilities', 'E4.3', 10],
  ['device vs devise', 'thiết bị (device - N) ≠ nghĩ ra kế hoạch (devise - V)', 'dùng nhầm devise khi nói thiết bị điện tử', 'tech_facilities', 'E4.2', 9],
  ['ensure vs insure', 'đảm bảo (ensure) ≠ mua bảo hiểm (insure)', 'dùng nhầm insure safety thay vì ensure safety', 'tech_facilities', 'E4.2', 10],
  ['information (uncountable)', 'thông tin (không thêm -s, không dùng an)', 'dùng nhầm many informations hoặc an information', 'tech_facilities', 'E4.2', 10],
  ['access (uncountable + to)', 'quyền truy cập (have access to, không dùng accesses)', 'dùng nhầm access into hoặc an access', 'tech_facilities', 'E4.2', 10],
  ['connect to Wi-Fi', 'kết nối vào mạng Wi-Fi', 'connect with Wi-Fi / link Wi-Fi', 'tech_facilities', 'E4.3', 8],
  ['run a diagnostic test', 'chạy bài kiểm tra chẩn đoán lỗi máy', 'do a diagnostic test / play a test', 'tech_facilities', 'E4.1', 8],
  ['go paperless', 'chuyển sang quy trình không dùng giấy', 'become no paper / do paperless', 'tech_facilities', 'E4.4', 8],

  // === 8. LEGAL & POLICY (38) ===
  ['comply with regulations', 'tuân thủ nghiêm ngặt các quy định', 'comply to regulations / obey with rules', 'legal_policy', 'E4.3', 10],
  ['adhere to guidelines', 'bám sát các hướng dẫn quy chuẩn', 'adhere with guidelines / follow to rules', 'legal_policy', 'E4.3', 10],
  ['abide by the terms', 'tuân theo các điều khoản đã ký', 'abide to the terms / abide with terms', 'legal_policy', 'E4.3', 9],
  ['violate a policy', 'vi phạm chính sách nội bộ', 'break down a policy / wrong a policy', 'legal_policy', 'E4.1', 9],
  ['enforce a rule', 'thực thi, áp dụng nghiêm quy định', 'force a rule / push a rule', 'legal_policy', 'E4.1', 9],
  ['implement a new policy', 'triển khai áp dụng chính sách mới', 'do a new policy / act a new policy', 'legal_policy', 'E4.1', 10],
  ['amend an agreement', 'sửa đổi bổ sung điều khoản thỏa thuận', 'fix an agreement / repair a contract', 'legal_policy', 'E4.5', 9],
  ['renew a lease', 'gia hạn hợp đồng thuê mặt bằng', 'extend new lease / open again lease', 'legal_policy', 'E4.1', 9],
  ['terminate a contract', 'chấm dứt hiệu lực hợp đồng', 'finish a contract / kill a contract', 'legal_policy', 'E4.1', 9],
  ['sign a nondisclosure agreement', 'ký thỏa thuận bảo mật thông tin', 'write a secret contract / sign NDA paper', 'legal_policy', 'E4.1', 9],
  ['obtain written consent', 'xin được sự chấp thuận bằng văn bản', 'get writing agree / take paper consent', 'legal_policy', 'E4.5', 9],
  ['obtain a building permit', 'xin cấp giấy phép xây dựng', 'take a building permit / buy a permit', 'legal_policy', 'E4.1', 9],
  ['disclose confidential data', 'tiết lộ thông tin bảo mật', 'open confidential data / tell secret data', 'legal_policy', 'E4.1', 9],
  ['be held liable for', 'phải chịu trách nhiệm pháp lý về', 'be liable about / responsible of', 'legal_policy', 'E4.3', 9],
  ['be exempt from taxes', 'được miễn trừ nghĩa vụ đóng thuế', 'be exempt of taxes / free with taxes', 'legal_policy', 'E4.3', 9],
  ['impose a fine', 'áp đặt mức phạt tiền', 'put a fine / give a penalty fine', 'legal_policy', 'E4.5', 9],
  ['resolve a legal dispute', 'giải quyết ổn thỏa tranh chấp pháp lý', 'fix a dispute / answer a dispute', 'legal_policy', 'E4.1', 8],
  ['in accordance with', 'phù hợp, tuân theo đúng quy định của', 'in accordance to / according with', 'legal_policy', 'E4.5', 10],
  ['pursuant to', 'căn cứ theo điều khoản pháp lý', 'pursuant with / pursuant of', 'legal_policy', 'E4.5', 8],
  ['with regard to', 'liên quan tới vấn đề gì', 'with regards to (dư -s) / regard about', 'legal_policy', 'E4.5', 10],
  ['on behalf of', 'thay mặt, đại diện cho tổ chức', 'in behalf for / by behalf of', 'legal_policy', 'E4.5', 10],
  ['in lieu of', 'thay thế cho khoản/mục nào', 'in lieu with / instead to', 'legal_policy', 'E4.5', 8],
  ['subject to approval', 'phải chờ cấp trên xem xét phê duyệt', 'subject for approval / depend approval', 'legal_policy', 'E4.5', 10],
  ['effective immediately', 'có hiệu lực thi hành ngay lập tức', 'effect immediately / effectively right now', 'legal_policy', 'E4.5', 9],
  ['take effect on', 'chính thức bắt đầu có hiệu lực vào ngày', 'have effect at / start effect in', 'legal_policy', 'E4.3', 10],
  ['remain in effect', 'vẫn tiếp tục giữ nguyên hiệu lực', 'stay on effect / keep in valid', 'legal_policy', 'E4.5', 9],
  ['accept vs except', 'chấp nhận (accept - V) ≠ ngoại trừ (except - Prep)', 'dùng nhầm except the offer thay vì accept the offer', 'legal_policy', 'E4.2', 10],
  ['advice vs advise', 'lời khuyên (advice - N) ≠ khuyên bảo (advise - V)', 'dùng nhầm an advice hoặc advise (danh từ)', 'legal_policy', 'E4.2', 10],
  ['principal vs principle', 'chính/hiệu trưởng (principal) ≠ nguyên tắc (principle)', 'nhầm company principals khi nói nguyên tắc', 'legal_policy', 'E4.2', 9],
  ['counsel vs council', 'luật sư/tư vấn (counsel) ≠ hội đồng (council)', 'nhầm legal council khi nói cố vấn pháp lý', 'legal_policy', 'E4.2', 8],
  ['strictly prohibited', 'bị nghiêm cấm tuyệt đối', 'strongly prohibited / heavily banned', 'legal_policy', 'E4.1', 9],
  ['verify identity', 'xác minh thông tin nhân thân', 'sure identity / check true identity', 'legal_policy', 'E4.1', 8],
  ['file a formal grievance', 'nộp đơn khiếu nại chính thức', 'send a grievance / make a complain', 'legal_policy', 'E4.5', 7],
  ['breach a contract', 'vi phạm hợp đồng đã giao kết', 'break out a contract / destroy contract', 'legal_policy', 'E4.1', 9],
  ['enter into an agreement', 'chính thức bước vào ký kết thỏa thuận', 'enter an agreement / go in agreement', 'legal_policy', 'E4.3', 9],
  ['meet regulatory requirements', 'đáp ứng đầy đủ yêu cầu pháp lý', 'enough legal requirements / fit law', 'legal_policy', 'E4.1', 9],
  ['seek legal counsel', 'tìm kiếm sự tư vấn từ luật sư', 'find legal advice / look legal lawyer', 'legal_policy', 'E4.5', 8],
  ['at one’s own discretion', 'tùy theo quyền quyết định của ai', 'by own decision / in own discretion', 'legal_policy', 'E4.5', 8],
];

// ---------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------
function fnv1aHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function cleanText(s, maxLen = 200) {
  const normalized = String(s || '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  if (normalized.length <= maxLen) return normalized;
  return `${normalized.slice(0, maxLen - 1).trimEnd()}…`;
}

function inferBandFromExamId(examId) {
  if (examId.includes('-450-')) return '450-550';
  if (examId.includes('-600-')) return '600-700';
  if (examId.includes('-750-')) return '750-850';
  return '850-990';
}

function bandToMidpoint(band) {
  if (band === '450-550') return 500;
  if (band === '600-700') return 650;
  if (band === '750-850') return 800;
  return 920;
}

function inferPartFromExamAndNum(examId, qNum) {
  if (examId.endsWith('-lc')) {
    if (qNum <= 6) return 1;
    if (qNum <= 31) return 2;
    if (qNum <= 70) return 3;
    return 4;
  }
  if (qNum <= 130) return 5;
  if (qNum <= 146) return 6;
  return 7;
}

function firstSentence(text, maxLen = 165) {
  const clean = cleanText(text, 400);
  if (!clean) return '';
  const m = clean.match(/^(.+?[.!?])(?:\s|$)/);
  const candidate = m && m[1].length >= 18 ? m[1] : clean;
  return cleanText(candidate, maxLen);
}

function stripOptionTag(text) {
  return String(text || '')
    .replace(/^(?:Loại\s+)?\([A-D]\)\s*[:–—-]?\s*/i, '')
    .replace(/\s*\([A-D]\)\s*/g, ' ')
    .replace(/[\s·|;]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseLetteredSegments(translationVi) {
  const raw = String(translationVi || '').replace(/\s+/g, ' ').trim();
  const map = new Map();
  if (!raw) return map;

  const regex = /\(([A-D])\)\s*/g;
  const hits = [];
  let m;
  while ((m = regex.exec(raw)) !== null) {
    hits.push({ opt: m[1], start: m.index + m[0].length, rawStart: m.index });
  }
  for (let i = 0; i < hits.length; i++) {
    const cur = hits[i];
    const end = i + 1 < hits.length ? hits[i + 1].rawStart : raw.length;
    let body = raw.slice(cur.start, end).replace(/[\s·|;]+$/g, '').trim();
    body = body.replace(/^[:–—-]\s*/, '').trim();
    if (body.length >= 4 && !map.has(cur.opt)) {
      map.set(cur.opt, cleanText(body, 92));
    }
  }
  return map;
}

const VI_BOUNDARY_RE =
  /(?=\s+(?:vì|là|để|mang|có|không|chỉ|cho|nên|giúp|hoặc|mới|thay|bởi|của|trong|nhưng|khi|với|được|đang|thì|nếu|đã|sẽ|và|hay|chứ|ở|tại|như|do|bằng|lệch|sai|thiếu|dư|cần|phải|đi|đứng|dùng|nói|chỉ|thường|ngược|khác|trái|rất|quá|lại|vẫn|chưa)\b|[.,;:!?()"”]|$)/i;

function cleanEnglishOptionToken(rawToken) {
  const trimmed = String(rawToken || '')
    .replace(/^[“"‘']+|[.,;:!?)"”'’]+$/g, '')
    .trim();
  if (!trimmed) return null;
  // Must be pure ASCII English letters/digits/punctuation (no Vietnamese diacritics)
  if (!/^[A-Za-z][A-Za-z0-9\s\-'’/]*$/.test(trimmed)) return null;
  // Strip accidental trailing single-letter artifact (except valid English "a" / "I")
  const words = trimmed.split(/\s+/);
  if (words.length > 1) {
    const last = words[words.length - 1];
    if (last.length === 1 && last !== 'a' && last !== 'I') {
      words.pop();
    }
  }
  const result = words.join(' ').trim();
  if (result.length < 1 || result.length > 44 || !/[A-Za-z]/.test(result)) return null;
  return result;
}

function extractPart56CorrectToken(exp, ans) {
  const text = String(exp || '');
  const patterns = [
    new RegExp(
      `(?:[Cc]họn|[Đđ]áp án(?:\\s+đúng)?(?:\\s+là)?)\\s*\\(${ans}\\)\\s*["“”‘']?([A-Za-z][A-Za-z0-9\\s\\-'’/]{0,44}?)${VI_BOUNDARY_RE.source}`,
      'i'
    ),
    new RegExp(
      `\\(${ans}\\)\\s+["“”‘']?([A-Za-z][A-Za-z0-9\\s\\-'’/]{0,44}?)${VI_BOUNDARY_RE.source}`,
      'i'
    ),
    /["“”]([A-Za-z][A-Za-z0-9\s\-'’/]{0,36})["“”]/,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const clean = cleanEnglishOptionToken(m[1]);
      if (clean) return clean;
    }
  }
  return null;
}

function extractPart56DistractorToken(dist, ans, avoidLower) {
  const text = String(dist || '');
  const re = new RegExp(
    `(?:[Ll]oại\\s+)?\\(([A-D])\\)\\s+["“”‘']?([A-Za-z][A-Za-z0-9\\s\\-'’/]{0,44}?)${VI_BOUNDARY_RE.source}`,
    'gi'
  );
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m[1].toUpperCase() === ans) continue;
    const clean = cleanEnglishOptionToken(m[2]);
    if (clean && clean.toLowerCase() !== avoidLower) {
      return clean;
    }
  }
  return null;
}

function extractPart347QuestionAndAnswer(translationVi, ans) {
  const raw = String(translationVi || '').replace(/\s+/g, ' ').trim();
  if (!raw) return null;
  const qMatch = raw.match(/Câu hỏi\s*:\s*([^·]+)/i);
  const aMatch = raw.match(new RegExp(`Đáp án(?:\\s+đúng)?\\s*\\(${ans}\\)\\s*:\\s*([^·]+)`, 'i'));
  if (!qMatch || !aMatch) return null;
  const qVi = cleanText(qMatch[1], 88);
  const aVi = cleanText(stripOptionTag(aMatch[1]), 88);
  if (qVi.length < 8 || aVi.length < 4) return null;
  return { qVi, aVi };
}

function extractDistractorClaimVi(distractorAnalysisVi, ans) {
  const raw = String(distractorAnalysisVi || '').replace(/\s+/g, ' ').trim();
  if (!raw) return null;
  const segments = raw.split(/[;.]/).map((s) => s.trim()).filter(Boolean);
  for (const seg of segments) {
    const mOpt = seg.match(/\(([A-D])\)/);
    if (mOpt && mOpt[1] === ans) continue;
    // Try extracting the false claim after "vì không nhắc đến / không phải / không có / không đề cập"
    const mClaim = seg.match(
      /(?:không nhắc đến(?: việc)?|không đề cập(?: đến| tới)?|không phải(?: là)?|không có(?: việc)?|chưa nhắc đến|không tổ chức)\s+([^,;().]{6,80})/i
    );
    if (mClaim && mClaim[1]) {
      let claim = mClaim[1]
        .replace(/^(?:chuyện|việc|tới|đến)\s+/i, '')
        .replace(/\s+(?:nào|trong bài|trong thông báo|ở đoạn văn|trong hội thoại)$/i, '')
        .trim();
      if (claim.length >= 6 && claim.length <= 82) {
        return claim.charAt(0).toUpperCase() + claim.slice(1);
      }
    }
  }
  return null;
}

function buildOrderedOptions(qKey, correctOpt, wrongOpt) {
  const c = cleanText(stripOptionTag(correctOpt), 92);
  const w = cleanText(stripOptionTag(wrongOpt), 92);
  const h = fnv1aHash(qKey);
  if (h % 2 === 0) {
    return { options: [c, w], correctIdx: 0 };
  }
  return { options: [w, c], correctIdx: 1 };
}

function pickContrastingVocabMeaning(pool, currentWordLower, currentMeaningLower, seed) {
  const len = pool.length;
  const start = seed % len;
  for (let offset = 0; offset < len; offset++) {
    const cand = pool[(start + offset) % len];
    if (
      cand.wordLower !== currentWordLower &&
      cand.meaningLower !== currentMeaningLower &&
      !cand.meaningLower.includes(currentMeaningLower) &&
      !currentMeaningLower.includes(cand.meaningLower)
    ) {
      return cand.meaning;
    }
  }
  return 'nghĩa khác không khớp ngữ cảnh bài đọc';
}

// ---------------------------------------------------------------------------
// BUILDERS
// ---------------------------------------------------------------------------
function buildParaphraseDataset() {
  const seen = new Set();
  const items = [];
  for (const tuple of RAW_PARAPHRASE_TUPLES) {
    const [fromPhrase, toPhrase, meaningVi, context, partBias, freqWeight, trapCode] = tuple;
    const dedupKey = `${fromPhrase.toLowerCase().trim()}::${toPhrase.toLowerCase().trim()}`;
    if (seen.has(dedupKey)) continue;
    if (!isDetailedTrapCode(trapCode)) {
      throw new Error(`Invalid trapCode in paraphrase-pairs: ${trapCode}`);
    }
    seen.add(dedupKey);
    const id = `para_${String(items.length + 1).padStart(3, '0')}`;
    items.push({
      id,
      fromPhrase: fromPhrase.trim(),
      toPhrase: toPhrase.trim(),
      meaningVi: meaningVi.trim(),
      context,
      partBias,
      freqWeight,
      trapCode,
    });
  }
  if (items.length < 300) {
    throw new Error(`Expected >= 300 paraphrase pairs, got ${items.length}`);
  }
  return items;
}

function buildCollocationDataset() {
  const seen = new Set();
  const items = [];
  for (const tuple of RAW_COLLOCATION_TUPLES) {
    const [pattern, meaningVi, wrongViTransfer, context, trapCode, freqWeight] = tuple;
    const dedupKey = pattern.toLowerCase().trim();
    if (seen.has(dedupKey)) continue;
    if (!/^E4\.[1-5]$/.test(trapCode)) {
      throw new Error(`Collocation trapCode must be E4.1..E4.5, got ${trapCode}`);
    }
    if (!wrongViTransfer || wrongViTransfer.trim().length < 4) {
      throw new Error(`Missing wrongViTransfer for collocation: ${pattern}`);
    }
    seen.add(dedupKey);
    const id = `coll_${String(items.length + 1).padStart(3, '0')}`;
    items.push({
      id,
      pattern: pattern.trim(),
      meaningVi: meaningVi.trim(),
      wrongViTransfer: wrongViTransfer.trim(),
      context,
      trapCode,
      freqWeight,
    });
  }
  if (items.length < 300) {
    throw new Error(`Expected >= 300 collocations, got ${items.length}`);
  }
  return items;
}

async function buildMiniQuizzes2800() {
  const files = (await fs.readdir(EXPLANATIONS_DIR))
    .filter((f) => /^toeic-ai-.*\.json$/i.test(f))
    .sort();

  if (files.length !== 28) {
    throw new Error(`Expected 28 gold-standard TOEIC explanation files, found ${files.length}`);
  }

  // First pass: load all 2,800 entries and build clean vocab pools by part
  const entries = [];
  /** @type {Record<number, Array<{ wordLower: string; meaning: string; meaningLower: string }>>} */
  const vocabPoolByPart = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };
  const globalVocabPool = [];

  for (const fileName of files) {
    const fullPath = path.join(EXPLANATIONS_DIR, fileName);
    const raw = JSON.parse(await fs.readFile(fullPath, 'utf8'));
    const examId = String(raw.examId || fileName.replace(/\.json$/i, ''));
    const band = inferBandFromExamId(examId);
    const bandMidpoint = bandToMidpoint(band);
    const rawQuestions = raw.questions && typeof raw.questions === 'object' ? raw.questions : {};

    const sortedNums = Object.keys(rawQuestions)
      .map((k) => Number(k))
      .filter((n) => Number.isInteger(n) && n > 0)
      .sort((a, b) => a - b);

    for (const qNum of sortedNums) {
      const entry = rawQuestions[String(qNum)];
      if (!entry || typeof entry !== 'object') continue;
      const part = inferPartFromExamAndNum(examId, qNum);
      entries.push({ examId, qNum, part, band, bandMidpoint, entry });

      if (Array.isArray(entry.vocabItems)) {
        for (const v of entry.vocabItems) {
          if (v && v.word && v.meaning) {
            const m = cleanText(v.meaning, 65);
            if (m.length >= 4) {
              const rec = {
                wordLower: String(v.word).toLowerCase().trim(),
                meaning: m,
                meaningLower: m.toLowerCase(),
              };
              vocabPoolByPart[part].push(rec);
              globalVocabPool.push(rec);
            }
          }
        }
      }
    }
  }

  if (entries.length !== 2800) {
    throw new Error(`Expected exactly 2,800 questions across 28 files, found ${entries.length}`);
  }

  const quizzes = [];
  const strategyCounts = { p1_photo: 0, p2_qr: 0, p56_blank: 0, p347_qa: 0, vocab_context: 0 };

  for (const item of entries) {
    const { examId, qNum, part, bandMidpoint, entry } = item;
    const qKey = `${examId}#${qNum}`;
    const id = `mq_${examId}_${qNum}`;
    const ans = ['A', 'B', 'C', 'D'].includes(String(entry.answer || '').toUpperCase())
      ? String(entry.answer).toUpperCase()
      : 'A';

    const trapCode = classifyDetailedTrapCode({
      part,
      partLabel: `Part ${part}`,
      theoryTitle: entry.theoryTitle,
      theoryFormula: entry.theoryFormula,
      trapNoteVi: entry.trapNoteVi,
      explanationVi: entry.explanationVi,
      evidenceQuote: entry.evidenceQuote,
    });

    const microExplainVi =
      firstSentence(entry.trapNoteVi, 165) ||
      firstSentence(entry.explanationVi, 165) ||
      cleanText(entry.theoryFormula || `Ghi nhớ trọng tâm ${entry.theoryTitle}`, 165);

    const quote = cleanText(entry.evidenceQuote, 105);
    const seed = fnv1aHash(qKey);

    let prompt = '';
    let correctOpt = '';
    let wrongOpt = '';
    let built = false;

    // Strategy 1: Part 1 — Spoken English photo description -> binary Vietnamese match
    if (part === 1) {
      const segs = parseLetteredSegments(entry.translationVi);
      const correctDesc = segs.get(ans);
      const wrongKeys = ['A', 'B', 'C', 'D'].filter((k) => k !== ans && segs.has(k));
      if (correctDesc && wrongKeys.length > 0 && quote.length >= 8) {
        const pickedWrongKey = wrongKeys[seed % wrongKeys.length];
        const wrongDesc = segs.get(pickedWrongKey);
        if (wrongDesc && wrongDesc.toLowerCase() !== correctDesc.toLowerCase()) {
          prompt = `Part 1 · Câu nghe "${quote}" mô tả đúng cảnh nào?`;
          correctOpt = correctDesc;
          wrongOpt = wrongDesc;
          built = true;
          strategyCounts.p1_photo += 1;
        }
      }
    }

    // Strategy 2: Part 2 — Question-Response binary match
    if (!built && part === 2) {
      const segs = parseLetteredSegments(entry.translationVi);
      const correctResp = segs.get(ans);
      const wrongKeys = ['A', 'B', 'C'].filter((k) => k !== ans && segs.has(k));
      const qViMatch = String(entry.translationVi || '').match(/Câu hỏi\s*:\s*([^·]+)/i);
      const enQPart = quote.includes('—') ? quote.split('—')[0].trim() : '';
      const headerQ = enQPart.length >= 8 ? `"${cleanText(enQPart, 85)}"` : qViMatch ? `"${cleanText(qViMatch[1], 85)}"` : `"${quote}"`;

      if (correctResp && wrongKeys.length > 0) {
        const pickedWrongKey = wrongKeys[seed % wrongKeys.length];
        const wrongResp = segs.get(pickedWrongKey);
        if (wrongResp && wrongResp.toLowerCase() !== correctResp.toLowerCase()) {
          prompt = `Part 2 · Khi nghe hỏi ${headerQ}, hồi đáp tự nhiên nhất là?`;
          correctOpt = correctResp;
          wrongOpt = wrongResp;
          built = true;
          strategyCounts.p2_qr += 1;
        }
      }
    }

    // Strategy 3: Part 5 & Part 6 — Exact English fill-in-the-blank binary choice
    if (!built && (part === 5 || part === 6) && /___/.test(quote)) {
      const cTok = extractPart56CorrectToken(entry.explanationVi, ans);
      const wTok = cTok ? extractPart56DistractorToken(entry.distractorAnalysisVi, ans, cTok.toLowerCase()) : null;
      if (cTok && wTok && cTok.toLowerCase() !== wTok.toLowerCase()) {
        prompt = `Điền nhanh chỗ trống: "${cleanText(quote, 125)}"`;
        correctOpt = cTok;
        wrongOpt = wTok;
        built = true;
        strategyCounts.p56_blank += 1;
      }
    }

    // Strategy 4: Part 3, 4, 7 — Evidence quote + Question -> Correct answer vs real distractor claim
    if (!built && (part === 3 || part === 4 || part === 7)) {
      const qa = extractPart347QuestionAndAnswer(entry.translationVi, ans);
      const wrongClaim = qa ? extractDistractorClaimVi(entry.distractorAnalysisVi, ans) : null;
      if (
        qa &&
        wrongClaim &&
        qa.aVi.toLowerCase() !== wrongClaim.toLowerCase() &&
        !qa.aVi.toLowerCase().includes(wrongClaim.toLowerCase()) &&
        !wrongClaim.toLowerCase().includes(qa.aVi.toLowerCase())
      ) {
        prompt = `Dẫn chứng: "${cleanText(quote, 82)}" → ${cleanText(qa.qVi, 78)}`;
        correctOpt = qa.aVi;
        wrongOpt = wrongClaim;
        built = true;
        strategyCounts.p347_qa += 1;
      }
    }

    // Strategy 5 (100% clean fallback): Contextual Keyword / Paraphrase Active Recall from vocabItems
    if (!built) {
      const vocab = Array.isArray(entry.vocabItems) && entry.vocabItems.length > 0 ? entry.vocabItems[0] : null;
      const word = vocab && vocab.word ? cleanText(vocab.word, 42) : cleanText(entry.theoryTitle, 42);
      const meaning = vocab && vocab.meaning ? cleanText(vocab.meaning, 78) : cleanText(entry.theoryFormula, 78);
      const pool = vocabPoolByPart[part].length >= 10 ? vocabPoolByPart[part] : globalVocabPool;
      const distractorMeaning = pickContrastingVocabMeaning(
        pool,
        word.toLowerCase(),
        meaning.toLowerCase(),
        seed + qNum * 31
      );

      prompt =
        quote.length >= 12
          ? `Trong câu "${cleanText(quote, 92)}", từ "${word}" có nghĩa đúng là?`
          : `Trong ngữ cảnh công sở TOEIC, cụm "${word}" mang nghĩa nào?`;
      correctOpt = meaning;
      wrongOpt = distractorMeaning;
      built = true;
      strategyCounts.vocab_context += 1;
    }

    const { options, correctIdx } = buildOrderedOptions(qKey, correctOpt, wrongOpt);

    // Strict per-quiz quality assertions
    if (options.length !== 2 || !options[0] || !options[1]) {
      throw new Error(`Invalid options generated for ${qKey}`);
    }
    if (options[0].toLowerCase() === options[1].toLowerCase()) {
      throw new Error(`Duplicate binary options generated for ${qKey}: ${options[0]}`);
    }
    if (prompt.length < 15) {
      throw new Error(`Prompt too short for ${qKey}: ${prompt}`);
    }
    if (microExplainVi.length < 10) {
      throw new Error(`microExplainVi too short for ${qKey}`);
    }

    quizzes.push({
      id,
      qKey,
      trapCode,
      bandMidpoint,
      prompt: cleanText(prompt, 195),
      options,
      correctIdx,
      microExplainVi,
    });
  }

  return { quizzes, strategyCounts };
}

// ---------------------------------------------------------------------------
// MAIN
// ---------------------------------------------------------------------------
async function main() {
  const t0 = performance.now();
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  const paraphrases = buildParaphraseDataset();
  const collocations = buildCollocationDataset();
  const { quizzes, strategyCounts } = await buildMiniQuizzes2800();

  const correctIdx0 = quizzes.filter((q) => q.correctIdx === 0).length;
  const correctIdx1 = quizzes.length - correctIdx0;

  await fs.writeFile(
    PARAPHRASE_OUT,
    JSON.stringify({ version: '1.0.0', count: paraphrases.length, items: paraphrases }),
    'utf8'
  );
  await fs.writeFile(
    COLLOCATION_OUT,
    JSON.stringify({ version: '1.0.0', count: collocations.length, items: collocations }),
    'utf8'
  );
  await fs.writeFile(
    MINI_QUIZ_OUT,
    JSON.stringify({ version: '1.0.0', count: quizzes.length, items: quizzes }),
    'utf8'
  );

  const elapsedMs = (performance.now() - t0).toFixed(1);
  console.log('=== WKG Phase 2 Datasets Builder ===');
  console.log(`Paraphrase Pairs: ${paraphrases.length} -> ${path.relative(ROOT_DIR, PARAPHRASE_OUT)}`);
  console.log(`Collocations VN : ${collocations.length} -> ${path.relative(ROOT_DIR, COLLOCATION_OUT)}`);
  console.log(`Mini-Quizzes 10s: ${quizzes.length} -> ${path.relative(ROOT_DIR, MINI_QUIZ_OUT)}`);
  console.log(`  Strategies    : ${JSON.stringify(strategyCounts)}`);
  console.log(`  Balance idx0/1: ${correctIdx0} / ${correctIdx1}`);
  console.log(`Build Time      : ${elapsedMs} ms`);
}

main().catch((err) => {
  console.error('[build-wkg-datasets] FAILED:', err);
  process.exit(1);
});
