'use client';

import React from 'react';
import { ExternalLink } from 'lucide-react';

/**
 * 3 annotated visual guide cards with red pointer arrows for Google AI Studio BYOK setup (UX-401).
 * Shared cleanly between PersonalGeminiKeyWizard (in-app) and /huong-dan (public guide)
 * so button labels and visual steps are 100% consistent everywhere.
 */
export function ByokVisualSteps({ compact = false }: { compact?: boolean }) {
  return (
    <div
      data-testid="byok-visual-steps"
      className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-3 gap-2.5' : 'md:grid-cols-3 gap-4'}`}
    >
      {/* STEP 1 */}
      <div
        className="rounded-xl border p-3 flex flex-col gap-2"
        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-[10.5px] font-bold px-2 py-0.5 rounded-full"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            Bước 1 · 15 giây
          </span>
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-semibold hover:underline"
            style={{ color: 'var(--accent-text)' }}
          >
            Mở trang
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        {/* Annotated SVG Mockup Step 1 */}
        <svg
          viewBox="0 0 240 96"
          role="img"
          aria-label="Minh họa Bước 1: Mở Google AI Studio và bấm Sign in with Google"
          className="w-full h-auto rounded-lg border"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
        >
          <rect x="0" y="0" width="240" height="18" fill="var(--bg2)" />
          <circle cx="10" cy="9" r="3" fill="#EF4444" />
          <circle cx="20" cy="9" r="3" fill="#F59E0B" />
          <circle cx="30" cy="9" r="3" fill="#22C55E" />
          <rect x="44" y="4" width="150" height="10" rx="4" fill="var(--card)" stroke="var(--border)" />
          <text x="50" y="11.5" fontSize="6.5" fill="var(--text2)" fontFamily="monospace">
            aistudio.google.com/apikey
          </text>
          <text x="16" y="38" fontSize="9.5" fontWeight="700" fill="var(--text)" fontFamily="sans-serif">
            Google AI Studio
          </text>
          <rect x="16" y="48" width="128" height="24" rx="6" fill="var(--blue)" />
          <text x="27" y="63" fontSize="8.5" fontWeight="700" fill="#FFFFFF" fontFamily="sans-serif">
            Sign in with Google
          </text>
          {/* Red arrow pointing directly at Sign in button */}
          <path d="M188 60 L150 60" stroke="#DC2626" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M156 54 L148 60 L156 66" fill="none" stroke="#DC2626" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <text x="162" y="49" fontSize="7.5" fontWeight="700" fill="var(--red-text)" fontFamily="sans-serif">
            Dùng Gmail
          </text>
          <text x="16" y="86" fontSize="7" fill="var(--text3)" fontFamily="sans-serif">
            Miễn phí 100% · Không cần thẻ ngân hàng
          </text>
        </svg>

        <div className="space-y-1">
          <p className="text-xs font-semibold">Mở Google AI Studio bằng Gmail</p>
          <p className="text-[11px] leading-snug" style={{ color: 'var(--text3)' }}>
            Đăng nhập bằng tài khoản Gmail thường. Nếu thấy hộp hỏi điều khoản thì tick đồng ý rồi bấm <strong>Continue</strong>.
          </p>
        </div>
      </div>

      {/* STEP 2 */}
      <div
        className="rounded-xl border p-3 flex flex-col gap-2"
        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
      >
        <span
          className="inline-block self-start text-[10.5px] font-bold px-2 py-0.5 rounded-full"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
        >
          Bước 2 · 20 giây
        </span>

        {/* Annotated SVG Mockup Step 2 */}
        <svg
          viewBox="0 0 240 96"
          role="img"
          aria-label="Minh họa Bước 2: Bấm Create API key và bỏ qua nút Set up billing"
          className="w-full h-auto rounded-lg border"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
        >
          <rect x="0" y="0" width="240" height="18" fill="var(--bg2)" />
          <text x="12" y="12" fontSize="7.5" fontWeight="700" fill="var(--text2)" fontFamily="sans-serif">
            API keys
          </text>
          <rect x="132" y="24" width="96" height="22" rx="6" fill="var(--blue)" />
          <text x="142" y="38" fontSize="8" fontWeight="700" fill="#FFFFFF" fontFamily="sans-serif">
            + Create API key
          </text>
          {/* Red arrow pointing to Create API key */}
          <path d="M90 35 L127 35" stroke="#DC2626" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M121 29 L129 35 L121 41" fill="none" stroke="#DC2626" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <text x="16" y="38" fontSize="8" fontWeight="700" fill="var(--red-text)" fontFamily="sans-serif">
            Bấm nút xanh này
          </text>
          {/* Crossed-out Set up billing warning */}
          <rect x="14" y="56" width="212" height="30" rx="6" fill="var(--red-soft)" stroke="var(--red-border)" />
          <text x="22" y="69" fontSize="7.5" fontWeight="700" fill="var(--red-text)" fontFamily="sans-serif">
            KHÔNG cần bấm &quot;Set up billing&quot; (nạp tiền)
          </text>
          <text x="22" y="80" fontSize="6.8" fill="var(--text2)" fontFamily="sans-serif">
            Bản Free của Google đủ dùng mượt hàng trăm câu hỏi mỗi ngày.
          </text>
        </svg>

        <div className="space-y-1">
          <p className="text-xs font-semibold">Bấm &ldquo;Create API key&rdquo; → Copy</p>
          <p className="text-[11px] leading-snug" style={{ color: 'var(--text3)' }}>
            Chọn dự án mặc định rồi bấm <strong>Copy</strong> mã bắt đầu bằng <code>AIza...</code>. <strong>Bỏ qua</strong> mục &ldquo;Set up billing&rdquo;.
          </p>
        </div>
      </div>

      {/* STEP 3 */}
      <div
        className="rounded-xl border p-3 flex flex-col gap-2"
        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
      >
        <span
          className="inline-block self-start text-[10.5px] font-bold px-2 py-0.5 rounded-full"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
        >
          Bước 3 · 10 giây
        </span>

        {/* Annotated SVG Mockup Step 3 */}
        <svg
          viewBox="0 0 240 96"
          role="img"
          aria-label="Minh họa Bước 3: Dán mã AIza và bấm Kiểm tra khóa ngay"
          className="w-full h-auto rounded-lg border"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
        >
          <rect x="12" y="14" width="132" height="24" rx="6" fill="var(--bg2)" stroke="var(--border2)" />
          <text x="19" y="29" fontSize="8" fill="var(--text)" fontFamily="monospace">
            AIzaSyD9...k3xQ
          </text>
          <rect x="150" y="14" width="78" height="24" rx="6" fill="var(--accent)" />
          <text x="159" y="29" fontSize="7.5" fontWeight="700" fill="#FFFFFF" fontFamily="sans-serif">
            Kiểm tra khóa
          </text>
          {/* Red arrow pointing to Kiểm tra khóa */}
          <path d="M189 58 L189 42" stroke="#DC2626" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M183 48 L189 40 L195 48" fill="none" stroke="#DC2626" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          {/* Green verified status banner */}
          <rect x="12" y="62" width="216" height="24" rx="6" fill="var(--green-soft)" stroke="var(--green-border)" />
          <circle cx="24" cy="74" r="4.5" fill="var(--green)" />
          <text x="34" y="77" fontSize="7.5" fontWeight="700" fill="var(--green-text)" fontFamily="sans-serif">
            Đèn xanh sáng — Đã lưu an toàn trên máy bạn!
          </text>
        </svg>

        <div className="space-y-1">
          <p className="text-xs font-semibold">Dán &amp; Bấm &ldquo;Kiểm tra khóa ngay&rdquo;</p>
          <p className="text-[11px] leading-snug" style={{ color: 'var(--text3)' }}>
            Dán nguyên chuỗi copy vào ô bên dưới (app tự lọc sạch mã <code>AIza...</code> nếu lỡ dán thừa chữ).
          </p>
        </div>
      </div>
    </div>
  );
}
