'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  Download,
  Edit3,
  GraduationCap,
  Headphones,
  Heart,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  BrandLogo,
  Button,
  Card,
  Checkbox,
  FilterChip,
  FormField,
  PageTabs,
  PaginationBar,
  PasswordInput,
  SearchInput,
  SelectInput,
  StatusBanner,
  Switch,
  TextInput,
} from '@/components/ui';

const ZONES = [
  { id: 'default', label: 'Brand Core (Warm Espresso Walnut)', icon: BookOpen },
  { id: 'dashboard', label: 'Dashboard (Warm Parchment)', icon: Sparkles },
  { id: 'journey', label: 'Journey (Forest Mist)', icon: ArrowRight },
  { id: 'vocab', label: 'Vocabulary (Botanical Paper)', icon: CheckCircle2 },
  { id: 'listening', label: 'Listening (Cool Mist + Audio)', icon: Headphones },
  { id: 'exam', label: 'TOEIC Exam (Academic Paper)', icon: GraduationCap },
  { id: 'tutor', label: 'AI Cô My (Muted Rose)', icon: Heart },
  { id: 'billing', label: 'Billing (Verified Forest)', icon: Check },
  { id: 'admin', label: 'Admin Console (Neutral Slate)', icon: Shield },
] as const;

export function UiKitShowcaseClient() {
  const [dark, setDark] = useState(false);
  const [search, setSearch] = useState('');
  const [selectVal, setSelectVal] = useState('toeic_750');
  const [switchA, setSwitchA] = useState(true);
  const [switchB, setSwitchB] = useState(false);
  const [checkA, setCheckA] = useState(true);
  const [checkB, setCheckB] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'controls' | 'states'>('overview');
  const [selectedChip, setSelectedChip] = useState<'all' | 'listening' | 'reading'>('all');
  const [page, setPage] = useState(2);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
  };

  return (
    <div className="min-h-dvh py-8 px-4 sm:px-6 lg:px-8" style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Top Bar */}
        <header
          className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="space-y-1">
            <BrandLogo size="md" subtitle="Interaction & Button Harmony Showcase (Dev)" />
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text2)' }}>
              Kiểm chứng trực quan toàn bộ hệ thống nút bấm, biểu mẫu, trạng thái tương tác và độ đồng bộ đa phân khu.
            </p>
          </div>
          <div className="wn-btn-group">
            <Button
              variant="secondary"
              size="md"
              onClick={toggleTheme}
              leftIcon={dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              data-testid="uikit-theme-toggle"
            >
              {dark ? 'Chế độ Sáng' : 'Chế độ Tối'}
            </Button>
          </div>
        </header>

        {/* 1. Button Variants */}
        <Card padding="lg" className="space-y-5">
          <div>
            <h2 className="wn-heading-section">1. Button Variants (7 cấp bậc thị giác)</h2>
            <p className="text-xs mt-1" style={{ color: 'var(--text2)' }}>
              Phân tách rõ ràng hành động chính, phụ, bổ trợ, tối giản, xác nhận tích cực và cảnh báo nguy hiểm.
            </p>
          </div>
          <div className="wn-btn-group">
            <Button variant="primary" rightIcon={<ArrowRight className="w-4 h-4" />}>Primary</Button>
            <Button variant="secondary" leftIcon={<Download className="w-4 h-4" />}>Secondary</Button>
            <Button variant="tertiary" leftIcon={<Sparkles className="w-4 h-4" />}>Tertiary / Soft</Button>
            <Button variant="outline" leftIcon={<Edit3 className="w-4 h-4" />}>Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="success" leftIcon={<Check className="w-4 h-4" />}>Success</Button>
            <Button variant="danger" leftIcon={<Trash2 className="w-4 h-4" />}>Destructive</Button>
          </div>

          <div className="pt-4 border-t grid grid-cols-1 md:grid-cols-2 gap-6" style={{ borderColor: 'var(--border)' }}>
            <div className="space-y-2.5">
              <p className="wn-label">2. Button Sizes (sm / md / lg)</p>
              <div className="wn-btn-group">
                <Button variant="primary" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />}>Nhỏ (sm)</Button>
                <Button variant="primary" size="md" leftIcon={<Plus className="w-4 h-4" />}>Tiêu chuẩn (md)</Button>
                <Button variant="primary" size="lg" leftIcon={<Plus className="w-4 h-4" />}>Lớn (lg)</Button>
              </div>
            </div>
            <div className="space-y-2.5">
              <p className="wn-label">3. Icon-Only Buttons (icon-sm / icon / icon-lg)</p>
              <div className="wn-btn-group">
                <Button variant="secondary" size="icon-sm" aria-label="Thông báo nhỏ"><Bell className="w-3.5 h-3.5" /></Button>
                <Button variant="secondary" size="icon" aria-label="Cài đặt"><Settings className="w-4 h-4" /></Button>
                <Button variant="tertiary" size="icon" aria-label="Làm mới"><RefreshCw className="w-4 h-4" /></Button>
                <Button variant="ghost" size="icon" aria-label="Chỉnh sửa"><Edit3 className="w-4 h-4" /></Button>
                <Button variant="primary" size="icon-lg" aria-label="Thêm mới"><Plus className="w-4 h-4" /></Button>
                <Button variant="danger" size="icon" aria-label="Xóa mục"><Trash2 className="w-4 h-4" /></Button>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t grid grid-cols-1 md:grid-cols-2 gap-6" style={{ borderColor: 'var(--border)' }}>
            <div className="space-y-2.5">
              <p className="wn-label">4. Interaction States (Loading & Disabled)</p>
              <div className="wn-btn-group">
                <Button variant="primary" loading>Đang lưu...</Button>
                <Button variant="secondary" loading>Đang tải...</Button>
                <Button variant="primary" disabled>Primary Disabled</Button>
                <Button variant="secondary" disabled>Secondary Disabled</Button>
                <Button variant="danger" disabled>Danger Disabled</Button>
              </div>
            </div>
            <div className="space-y-2.5">
              <p className="wn-label">5. Standard Modal Footer Grouping</p>
              <div className="p-3 rounded-xl border" style={{ backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)' }}>
                <div className="wn-modal-footer">
                  <Button variant="ghost">Đặt lại</Button>
                  <Button variant="secondary">Hủy bỏ</Button>
                  <Button variant="primary">Lưu thay đổi</Button>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* 2. Form Controls, Tabs, Chips, Badges & Pagination */}
        <Card padding="lg" className="space-y-6">
          <h2 className="wn-heading-section">6. Form Controls, Tabs, Badges & Pagination</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <FormField label="Tìm kiếm" htmlFor="uk-search">
              <SearchInput
                id="uk-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onClear={() => setSearch('')}
                placeholder="Tìm từ vựng, bộ đề..."
              />
            </FormField>
            <FormField label="Email đăng nhập" htmlFor="uk-email" hint="Dùng để nhận mã OTP">
              <TextInput id="uk-email" type="email" placeholder="name@wordnest.vn" />
            </FormField>
            <FormField label="Mật khẩu" htmlFor="uk-pass">
              <PasswordInput id="uk-pass" defaultValue="WordNest2026" />
            </FormField>
            <FormField label="Mục tiêu TOEIC" htmlFor="uk-select">
              <SelectInput
                id="uk-select"
                value={selectVal}
                onChange={(e) => setSelectVal(e.target.value)}
                className="w-full"
              >
                <option value="toeic_550">TOEIC 550+</option>
                <option value="toeic_750">TOEIC 750+</option>
                <option value="toeic_900">TOEIC 900+</option>
              </SelectInput>
            </FormField>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
            <div className="space-y-3">
              <p className="wn-label">Switches & Checkboxes</p>
              <div className="flex flex-wrap items-center gap-6">
                <Switch checked={switchA} onChange={setSwitchA} label="Nhắc ôn từ mỗi tối" />
                <Switch checked={switchB} onChange={setSwitchB} label="Chế độ thi nghiêm ngặt" />
              </div>
              <div className="flex flex-wrap items-center gap-5 pt-1">
                <Checkbox checked={checkA} onChange={setCheckA} label="Ghi nhớ đăng nhập 90 ngày" />
                <Checkbox checked={checkB} onChange={setCheckB} label="Gửi báo cáo tuần" />
              </div>
            </div>
            <div className="space-y-3">
              <p className="wn-label">Error Input & Status Banner</p>
              <FormField label="Mã kích hoạt" htmlFor="uk-err" error="Mã không hợp lệ hoặc đã hết hạn.">
                <TextInput id="uk-err" invalid defaultValue="INVALID-CODE" />
              </FormField>
            </div>
          </div>

          <div className="space-y-4 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
            <PageTabs
              ariaLabel="Demo tabs"
              activeId={activeTab}
              onSelect={setActiveTab}
              tabs={[
                { id: 'overview', label: 'Tổng quan', badge: '12' },
                { id: 'controls', label: 'Bộ điều khiển' },
                { id: 'states', label: 'Trạng thái' },
              ]}
            />
            <div className="flex flex-wrap items-center gap-2">
              <FilterChip selected={selectedChip === 'all'} onClick={() => setSelectedChip('all')} count={24}>Tất cả</FilterChip>
              <FilterChip selected={selectedChip === 'listening'} onClick={() => setSelectedChip('listening')} count={12}>Listening</FilterChip>
              <FilterChip selected={selectedChip === 'reading'} onClick={() => setSelectedChip('reading')} count={12}>Reading</FilterChip>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neutral">Neutral</Badge>
              <Badge tone="accent">Accent</Badge>
              <Badge tone="success">Success</Badge>
              <Badge tone="warning">Warning</Badge>
              <Badge tone="danger">Danger</Badge>
              <Badge tone="info">Info</Badge>
              <Badge tone="teal">Teal</Badge>
              <Badge tone="indigo">Indigo</Badge>
              <Badge tone="rose">Rose</Badge>
              <Badge tone="sky">Sky</Badge>
              <Badge tone="locked">Locked</Badge>
            </div>
            <StatusBanner
              tone="info"
              title="Đồng bộ tự động"
              message="Tiến độ học và từ vựng FSRS v5 được lưu an toàn theo tài khoản của bạn."
            />
            <PaginationBar
              page={page}
              totalPages={5}
              totalItems={118}
              pageSize={25}
              itemLabel="học viên"
              onPageChange={setPage}
            />
          </div>
        </Card>

        {/* 3. Cross-Zone Button Harmony */}
        <Card padding="lg" className="space-y-4">
          <div>
            <h2 className="wn-heading-section">7. Cross-Zone Button Harmony (9 Phân Khu)</h2>
            <p className="text-xs mt-1" style={{ color: 'var(--text2)' }}>
              Mỗi phân khu mang màu sắc đặc trưng riêng nhưng giữ nguyên tỷ lệ chiều cao, bo góc, khoảng cách icon và cảm giác bấm.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {ZONES.map((z) => {
              const Icon = z.icon;
              return (
                <div
                  key={z.id}
                  data-zone={z.id === 'default' ? undefined : z.id}
                  className="p-4 rounded-[var(--radius-card)] border space-y-3"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold" style={{ color: 'var(--text)' }}>{z.label}</span>
                    <Badge tone="accent">{z.id}</Badge>
                  </div>
                  <div className="wn-btn-group">
                    <Button variant="primary" size="sm" leftIcon={<Icon className="w-3.5 h-3.5" />}>Hành động chính</Button>
                    <Button variant="tertiary" size="sm">Phụ</Button>
                    <Button variant="secondary" size="icon-sm" aria-label={`Cài đặt ${z.label}`}>
                      <Settings className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
