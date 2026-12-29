import React from 'react';
import type { Metadata } from 'next';
import { TeacherClubPortal } from '@/components/TeacherClubPortal';

export const metadata: Metadata = {
  title: 'Cổng Giáo viên & CLB Tiếng Anh — WordNest',
  description:
    'Quản lý lớp học TOEIC và CLB sinh viên: tạo mã lớp 6 ký tự, nhập CSV không tốn OTP, giao bài tập tuần chống rời tab, theo dõi 4 cột & chuyển ghế linh hoạt.',
  alternates: {
    canonical: '/giao-vien',
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function TeacherPortalPage() {
  return <TeacherClubPortal />;
}
