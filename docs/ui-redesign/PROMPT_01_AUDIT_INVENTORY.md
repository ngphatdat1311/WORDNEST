# PROMPT 1/10 — WORDNEST Complete UI/UX Audit & Design Inventory

- **Date:** 2026-12-29
- **Branch:** `feature/ui-ux-platform-redesign` (from `integration/wordnest-production-readiness @ bff4f70`)
- **Coverage:** 100% of platform routes (11 Next.js App Router pages/system files) and UI components (~126 `.tsx`/`.ts` UI modules across 4 major areas).

---

## 1. Complete Route & Functional Area Coverage Matrix

| Area | Route / Entry Point | Core Files | Redesign Milestone |
|---|---|---|---|
| **A. Public Website & Legal** | `/` (anon), `/gioi-thieu` | `src/app/page.tsx`, `src/app/gioi-thieu/page.tsx`, `MarketingChrome.tsx`, `MarketingMotion.tsx`, `EarlyBirdWaitlistCard.tsx`, `LandingTrialButton.tsx` | Prompt 3 |
| | `/bang-gia` | `src/app/bang-gia/page.tsx`, `PricingInteractive.tsx` | Prompt 3 |
| | `/huong-dan` | `src/app/huong-dan/page.tsx` | Prompt 3 |
| | `/chinh-sach-bao-mat`, `/chinh-sach-hoan-tien`, `/dieu-khoan` | `src/app/chinh-sach-bao-mat/page.tsx`, `chinh-sach-hoan-tien/page.tsx`, `dieu-khoan/page.tsx` | Prompt 3 |
| | System Boundaries (`error`, `global-error`, `404`) | `src/app/error.tsx`, `src/app/global-error.tsx`, `src/app/not-found.tsx` | Prompt 3 |
| **B. Authentication & Onboarding** | Auth Gate (Login / Register / Forgot / 2FA / Quick Trial) | `LoginGate.tsx`, `auth/LoginPasswordForm.tsx`, `RegisterOtpForm.tsx`, `ForgotPasswordOtpForm.tsx`, `TwoFactorVerifyForm.tsx`, `QuickTrialModal.tsx` | Prompt 3 |
| | First Launch & Onboarding | `SplashIntro.tsx`, `OnboardingWizard.tsx` | Prompt 3 |
| **C. Global Design System** | Tokens, Fonts & Shared UI Primitives | `src/app/globals.css`, `src/app/layout.tsx`, `src/components/ui/*` (`Badge`, `Button`, `Card`, `FormControls`, `PageLayout`, `StateDisplay`), `ConfirmDialog.tsx`, `LoadingSkeleton.tsx`, `ErrorBoundary.tsx`, `OfflineStatusBanner.tsx` | Prompt 2 |
| **D. Main App Shell, Dashboard, Journey & Analytics** | App Shell & Navigation | `AppShell.tsx`, `shell/AppShellNavigation.tsx`, `CommandPalette.tsx`, `GuidedTourOverlay.tsx` | Prompt 4 |
| | Home Dashboard (`home`) | `HomeView.tsx`, `StarterChecklistCard.tsx`, `RoadmapStepperCard.tsx` | Prompt 4 |
| | Learning Journey (`journey`) | `journey/JourneyView.tsx`, `JourneyMapCard.tsx`, `JourneyBossModal.tsx` | Prompt 4 |
| | Progress & Analytics (`progress`) | `ProgressView.tsx` | Prompt 4 |
| **E. TOEIC Exam, Listening & Vocabulary** | TOEIC Exam Hub & Studio (`exam`) | `ExamView.tsx`, `exam/ExamStudio.tsx`, `WordPaperEditor.tsx`, `PdfExamViewer.tsx`, `InlineAnswerDock.tsx`, `CustomExamBuilderPanel.tsx`, `ExamWarmupModal.tsx`, `ExamRoadmapMindMap.tsx`, `SpeakingWritingStudio.tsx`, `QuestionReportModal.tsx`, `exam/studio/*` | Prompt 5 |
| | Dictation / Listening & Shadowing (`dictation`) | `DictationView.tsx`, `dictation/DictationPlayerStudio.tsx`, `dictation/studio/*`, `AudioUploadModal.tsx`, `ManualTranscriptModal.tsx`, `ShadowingPanel.tsx` | Prompt 5 |
| | Vocabulary Hub, Decks, Wordlist & Practice | `VocabHubView.tsx`, `VocabDeckLibrary.tsx`, `WordlistView.tsx`, `wordlist/*`, `AddWordView.tsx`, `EmptyVocabState.tsx`, `FlashcardView.tsx`, `QuizView.tsx`, `SpellingView.tsx`, `VocabArcadeView.tsx`, `AirCombatView.tsx`, `game/*`, `mindmap/XMindCanvas.tsx` | Prompt 5 |
| **F. AI Cô My & Personal Learning** | Cô My Tutor Drawer & Controls | `exam/studio/TutorDrawerPanel.tsx`, `QuickExplanationCard.tsx`, `TutorChatMessagesList.tsx`, `TutorChatInputBar.tsx`, `EducatorPortraitCard.tsx`, `exam/TeacherControlPanel.tsx`, `TeacherAvatar.tsx` | Prompt 6 |
| | Human Messaging (`messages`) & BYOK | `ChatView.tsx`, `chat/*`, `PersonalGeminiKeyWizard.tsx`, `ByokVisualSteps.tsx`, `WordLookupPopover.tsx` | Prompt 6 |
| **G. Account, Subscription, PayOS & Teacher Portal** | Account & Billing Modals | `AccountProfileModal.tsx`, `BillingCheckoutModal.tsx`, `DesktopLegacyQuarantineSection.tsx` | Prompt 7 |
| | Teacher & Club Portal (`/giao-vien`) | `src/app/giao-vien/page.tsx`, `TeacherClubPortal.tsx` | Prompt 7 |
| | Global Utility Modals | `ShareableResultCardModal.tsx`, `QuickHelpModal.tsx`, `UpdateNoticeModal.tsx` | Prompt 7 |
| **H. Admin Super Control Center** | Admin Shell, 10 Sections & Modals | `AdminPortalShell.tsx`, `admin/tabs/*` (Overview, Users, UserInspector, AiKeys, Database, Telemetry, System, SystemConfig), `admin/AdminCommercialCockpit.tsx`, `admin/commercial/*` (Revenue, Coupons, Feedback, Waitlist), `admin/AdminAiPromptPanel.tsx`, `AdminEditUserModal.tsx`, `AdminReasonConfirmDialog.tsx`, `AdminTwoFactorModal.tsx` | Prompt 8 |

---

## 2. Consolidated Critical & High-Priority UI/UX Findings

### P0 — Critical Bugs, Accessibility & Trust Defects (Must Fix Immediately)
1. **WCAG AA Contrast Failure on Primary Accent Button (`src/app/globals.css:22,26`):** `--accent: #8B6F47` with white text yields `~4.45:1` (< 4.5:1 AA for normal text).
2. **Missing Password Visibility Toggle on Register & Forgot Forms (`RegisterOtpForm.tsx:320-335`, `ForgotPasswordOtpForm.tsx:249-264`):** Props passed from `LoginGate` but no toggle button rendered.
3. **2.1s Blocking Dark Splash + Brand Violation (`SplashIntro.tsx:44,218`):** Blocks web entry with no skip and displays `"AI English Studio · IELTS & TOEIC"` (violating WordNest's brand rules).
4. **Unlabeled Inputs in B2B Quote Modal (`PricingInteractive.tsx:400-424`):** Relies solely on placeholder text (WCAG 3.3.2).
5. **Hardcoded Wrong Plan-Switch Warning Title (`BillingCheckoutModal.tsx:891-893`):** Always says `"Tự Học → Gia Sư Pro"` even on downgrades or Club switches.
6. **Dead Code Breaks Landscape Certificate Co-Branding & Referral QR (`ShareableResultCardModal.tsx:240, 374-409`):** Early `return;` skips Club Logo/Name & QR rendering in Landscape mode.
7. **Unconfirmed Destructive Actions:**
   - `AdminUsersTab.tsx:106-123` locks users on 1 click with no confirmation or audit reason.
   - `AdminAiKeysTab.tsx:127-140` uses native `window.confirm()` instead of `AdminReasonConfirmDialog`.
   - `AccountProfileModal.tsx:303-331` revokes remote devices without confirmation.
8. **Mobile Mock Test Tab Mislabeled (`ExamReturnToDraftBanner.tsx:182,191`):** Shows `"Cô My & Lời giải"` during strict Mock mode instead of `"Phiếu tô OMR"`.
9. **Stacked Mobile Banners Crush Exam Paper (`ExamStudio.tsx:1273-1344`):** Up to 5 stacked bars + audio bar consume ~50% of 390×844 viewport.
10. **Hardcoded Shell Offsets in ExamStudio (`ExamStudio.tsx:1256`, `ExamHeaderBar.tsx:494`):** Hardcoded `top-14 lg:left-64` couples studio to fixed shell dimensions.

### P1 — Systemic Visual & UX Defects
- **Monochrome Cream/Brown Collapse (`globals.css:12-49`):** Every functional area uses the same `#F5F0E6` background + `#8B6F47` brown accent; `--teal-text` is literally brown `#735936`, `--forest-dark` is espresso `#2C241C`.
- **Zero Shared UI Primitive Adoption in Public/Auth:** 0/26 Area 1 files use `src/components/ui/*`.
- **Card Fatigue & Duplicate CTAs:** `/gioi-thieu` stacks 8 consecutive card blocks with 4 above-the-fold CTAs; `/bang-gia` stacks 12+ pricing/tier cards; `HomeView` duplicates Placement & Journey CTAs 2–3 times.
- **Triple-Stacked Vocab Headers (`VocabHubView` + child views):** Consumes ~520px on mobile before the first word card appears.
- **Flat Beige Journey Grid (`JourneyMapCard.tsx:446-555`):** RPG 6-stage journey renders as an admin-like beige grid with 4 levels of nested boxes inside Stage 1 (~1,800px mobile scroll).
- **Kitchen-Sink Progress Page (`ProgressView.tsx`):** Mixes analytics, 512-line curriculum roadmap, and technical BYOK/Reset settings in one 1,267-line scroll.
- **Crowded ExamHeaderBar (11 controls) & Raw `<audio controls>` (`DictationHeaderBar.tsx:447`, `SpeakingWritingStudio.tsx:1558`):** High cognitive load during exams and unstyled browser audio bars in listening modules.
- **AI Cô My Lacks Companion Identity (`TutorDrawerPanel.tsx`):** Hardcoded `mouthLevel={0}` & `persona="minh"`, single-line `<input>` composer, utility key pill cluttering portrait header, placeholder vocab meaning on quick-save, raw `<a href="/bang-gia">` reload inside active exam.
- **Untabbed 1,285-Line Account Modal & Missing Coupon Preview / QR Timer in Billing:** `AccountProfileModal` dumps 7 domains into 1 scroll; `BillingCheckoutModal` lacks inline coupon preview & QR expiry countdown.
- **Admin Portal Looks Like Student Editorial App (`AdminPortalShell.tsx`):** Uses warm student serif/paper look + `max-w-6xl` cap + unpaginated/truncated tables (`.slice(0, 40)` / `.slice(0, 50)`) + global refresh thrash.
- **Mobile Navigation Overcrowding:** Marketing sticky header consumes ~114px on mobile; AppShell mobile top bar packs 5–7 icon buttons and duplicates Messages/Profile with the More sheet.

---

## 3. Visual Identity Evolution Blueprint (Multi-Zone Architecture)

WordNest retains its recognizable **Warm Ivory Paper & Espresso Editorial** brand DNA as the unifying anchor, while introducing **controlled, intentional domain visual zones** (each WCAG AA compliant in Light & Dark modes):

| Functional Zone | Data Attribute / Token Scope | Primary Accent (Light / Dark) | Surface & Layout Personality |
|---|---|---|---|
| **Brand Core & Public Editorial** | Default (`:root`) | **Oxford Forest** `#1E5641` / `#4ADE9F` + Warm Walnut `#7A4F2B` secondary | Editorial ivory paper (`#F7F3EB`), crisp white bands, dark forest inverse footer/CTA |
| **Dashboard ("Hôm nay")** | `[data-zone="dashboard"]` | **Warm Terracotta / Amber** `#B45309` / `#F59E0B` | Asymmetric morning-desk bento grid, radial goal ring, warm parchment hero |
| **Journey ("Hành trình")** | `[data-zone="journey"]` | **Expedition Emerald** `#0F766E` / `#2DD4BF` + Star Gold `#D97706` | Connected milestone trail, step-rail nodes, obsidian Boss arena |
| **Vocabulary & Practice** | `[data-zone="vocab"]` | **Botanical Sage & Teal** `#15803D` / `#34D399` | Tactile stacked flashcards, color-coded deck spines, clean focus practice canvas |
| **Listening & Dictation** | `[data-zone="listening"]` | **Studio Sky & Deep Cyan** `#0369A1` / `#38BDF8` | Immersive media studio with dark-framed player, custom scrubber & waveform feel |
| **TOEIC Exam Studio** | `[data-zone="exam"]` | **Academic Indigo & Slate** `#3730A3` / `#818CF8` | Distraction-free high-contrast exam paper, structured OMR sheet, minimal 3-zone header |
| **AI Cô My Companion** | `[data-zone="tutor"]` | **Warm Plum / Rose Ink** `#9D174D` / `#F472B6` + Soft Rose Tint `#FDF2F6` | Distinct 1-on-1 study desk, pinned Tier-1 answer sheet, expressive animated portrait, auto-grow composer |
| **Progress & Analytics** | `[data-zone="analytics"]` | **Data Indigo & Emerald** `#3B5BDB` / `#60A5FA` | Clean data-journal layout, area-filled interactive charts, 5-step emerald heatmap |
| **Billing, PayOS & Trust** | `[data-zone="billing"]` | **Trust Navy & Verified Green** `#1D4ED8` / `#60A5FA` + `#15803D` | Transparent 2-step checkout, live coupon preview, QR countdown, trust badges |
| **Admin Super Control Center** | `[data-zone="admin"]` | **Operational Slate & Cobalt** `#2563EB` / `#60A5FA` on Cool Slate `#F4F6F9` / `#0F141B` | High-density mission-control console, crisp sans-serif headings, fluid `1440px` tables, RBAC & env pills |

---

## 4. Acceptance Status for Prompt 1/10
- [x] 100% of Next.js routes (11) and UI components (~126) inventoried.
- [x] Deep 20-dimension audit completed with exact `file:line` references and P0–P3 severity.
- [x] Multi-zone Visual Identity Blueprint defined to guide Prompts 2–10 cleanly.
- [x] Zero business logic or code modified during audit phase.
