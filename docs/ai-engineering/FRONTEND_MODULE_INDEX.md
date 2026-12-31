# WordNest v3.4.0 — Frontend Module Index

Scannable domain-by-domain map of user-facing Next.js App Router pages (`src/app/`), React components (`src/components/`), Zustand store slices (`src/store/`), shared UI/label primitives, key Playwright E2E selectors (`scripts/e2e-verify.mjs`), and architectural ceilings.

> **Architectural Ceilings (CI-Enforced):** `src/components/exam/ExamStudio.tsx` `< 1,600` lines · `src/components/AdminPortalShell.tsx` `< 1,200` lines.
> **Accessibility Baseline (WCAG 2.2 AA):** Skip-to-Content (`#main-content`), `:focus-visible`, `44×44px` mobile touch targets, `role="dialog"` + `useDialogA11y` / `useModalEscape` on modals/drawers, and `role="status"` on toast banners.

---

## 1. Marketing & Public Pages

- **Entry Pages (`src/app/`):**
  - `page.tsx` *(Landing / App Router switch)*, `bang-gia/page.tsx`, `gioi-thieu/page.tsx`, `huong-dan/page.tsx`, `giao-vien/page.tsx`
  - Legal & SEO: `dieu-khoan/page.tsx`, `chinh-sach-bao-mat/page.tsx`, `chinh-sach-hoan-tien/page.tsx`, `robots.ts`, `sitemap.ts`, `opengraph-image.tsx`
  - Root & Error Boundaries: `layout.tsx`, `globals.css`, `error.tsx`, `global-error.tsx`, `not-found.tsx`, `dev/ui-kit/{page.tsx,UiKitShowcaseClient.tsx}`
- **Sub-Components (`src/components/marketing/`):**
  - `MarketingChrome.tsx`, `MarketingMotion.tsx`, `PricingInteractive.tsx`, `LandingTrialButton.tsx`, `EarlyBirdWaitlistCard.tsx`
- **Key E2E Selectors:** `public-header-cta`, `pricing-cta-self_study`, `pricing-cta-pro`

---

## 2. Auth, Onboarding & App Shell

- **Entry Components (`src/components/`):**
  - `AppShell.tsx`, `LoginGate.tsx`, `SplashIntro.tsx`, `OnboardingWizard.tsx`, `AccountProfileModal.tsx`, `BillingCheckoutModal.tsx`, `CommandPalette.tsx`, `QuickHelpModal.tsx`, `UpdateNoticeModal.tsx`, `OfflineStatusBanner.tsx`, `GuidedTourOverlay.tsx`, `ObservabilityProvider.tsx`, `ErrorBoundary.tsx`
- **Sub-Components (`src/components/shell/` & `src/components/auth/`):**
  - Shell: `AppShellNavigation.tsx`, `useAppUpdater.ts`, `useCloudAuthSync.ts` *(pure sync engine in `src/lib/cloud-auth-sync-engine.ts`)*, `useDesktopExtensionInbox.ts`, `useGlobalShortcuts.ts`
  - Auth: `LoginPasswordForm.tsx`, `RegisterOtpForm.tsx`, `ForgotPasswordOtpForm.tsx`, `TwoFactorVerifyForm.tsx`, `QuickTrialModal.tsx`
- **Zustand Slices:** `src/store/slices/uiSlice.ts`, `src/store/slices/settingsSlice.ts`
- **Key E2E Selectors:** `splash-intro`, `login-gate`, `login-form`, `login-submit-btn`, `auth-tab-login`, `auth-tab-register`, `auth-error-banner`, `register-form`, `register-email-input`, `register-send-otp-btn`, `onboarding-wizard-dialog`, `onboarding-goal-toeic_550`, `onboarding-skip-test-btn`, `onboarding-finish-btn`, `placement-result-panel`, `nav-home`, `nav-vocab`, `nav-exam`, `nav-dictation`, `nav-progress`, `mobile-nav-exam`, `mobile-nav-more`

---

## 3. Home, Roadmap Journey & Analytics

- **Entry Components (`src/components/`):**
  - `HomeView.tsx`, `ProgressView.tsx`, `RoadmapStepperCard.tsx`, `StarterChecklistCard.tsx`, `PersonalGeminiKeyWizard.tsx`, `ByokVisualSteps.tsx`, `ShareableResultCardModal.tsx`, `DesktopLegacyQuarantineSection.tsx`
- **Sub-Components (`src/components/journey/` & `src/components/mindmap/`):**
  - Journey: `JourneyView.tsx`, `JourneyMapCard.tsx`, `JourneyBossModal.tsx`
  - Mindmap: `XMindCanvas.tsx`
- **Zustand Slices:** `src/store/slices/roadmapSlice.ts`, `src/store/slices/settingsSlice.ts`
- **Key E2E Selectors:** `home-toggle-roadmap-btn`, `toeic-only-track-badge`, `journey-map-card`, `journey-hud-xp`, `journey-mini-check`, `journey-mini-check-q-0-opt-1`, `btn-stage-complete-lesson`, `progress-weekly-schedule-section`, `gemini-key-card`

---

## 4. Vocabulary, Wordlist & FSRS v5

- **Entry Components (`src/components/`):**
  - `VocabHubView.tsx`, `FlashcardView.tsx`, `WordlistView.tsx`, `VocabDeckLibrary.tsx`, `AddWordView.tsx`, `QuizView.tsx`, `SpellingView.tsx`, `WordLookupPopover.tsx`, `EmptyVocabState.tsx`
- **Sub-Components (`src/components/wordlist/`):**
  - `WordlistModals.tsx`, `VocabMindMap.tsx`
- **Zustand Slices:** `src/store/slices/vocabSlice.ts`
- **Key E2E Selectors:** `vocab-hub-view`, `vocab-hub-tab-wordlist`, `vocab-hub-tab-decks`, `vocab-hub-tab-practice`, `vocab-practice-switcher`, `vocab-practice-quiz`, `vocab-practice-spelling`, `vocab-practice-game`

---

## 5. TOEIC Exam Studio & Cô My AI Tutor

- **Entry Components (`src/components/`):**
  - `ExamView.tsx`, `exam/ExamStudio.tsx` *(ceiling `< 1,600` lines)*
- **Sub-Components (`src/components/exam/` & `src/components/exam/studio/` & `src/components/exam/pdf/` & `src/components/exam/paper/`):**
  - Exam Library & Tools: `CustomExamBuilderPanel.tsx`, `ExamWarmupModal.tsx`, `ExamRoadmapMindMap.tsx`, `WordPaperEditor.tsx`, `PdfExamViewer.tsx`, `InlineAnswerDock.tsx`, `ListeningAudioBar.tsx`, `InlineTeacherCoachButton.tsx`, `TeacherAvatar.tsx`, `TeacherControlPanel.tsx`, `AntigravityConnectionModal.tsx`, `QuestionReportModal.tsx`
  - Paper DOM Engine (`exam/paper/`): `teacher-mark-dom.ts`
  - Studio Chrome & Hooks (`exam/studio/`): `ExamHeaderBar.tsx`, `ExamCountdownTimer.tsx`, `ExamStudioModals.tsx`, `ExamResultSummaryBanner.tsx`, `ExamReturnToDraftBanner.tsx`, `MockOmrSheet.tsx`, `QuickExplanationCard.tsx`, `EducatorPortraitCard.tsx`, `TutorDrawerPanel.tsx`, `TutorChatMessagesList.tsx`, `TutorChatInputBar.tsx`, `studio-helpers.ts`, `useExamDraft.ts`, `useExamPaperResources.ts`, `useExamAnnotations.ts`, `useExamShortcuts.ts`, `useExamTutorTurn.ts`, `useTutorVoice.ts`, `useAntiTabSwitchGuard.tsx`
  - PDF Engine (`exam/pdf/`): `PdfToolbar.tsx`, `PdfPageOverlayLayer.tsx`, `pdf-text-extraction.ts`, `pdf-types.ts`, `usePdfViewportControls.ts`
- **Zustand Slices:** `src/store/slices/examSlice.ts`
- **Key E2E Selectors:** `exam-card`, `exam-submit-confirm-dialog`

---

## 6. Dictation, Speaking & Writing & Arcade Games

- **Entry Components (`src/components/`):**
  - `DictationView.tsx`, `ShadowingPanel.tsx`, `exam/SpeakingWritingStudio.tsx`, `VocabArcadeView.tsx`, `AirCombatView.tsx`
- **Sub-Components:**
  - Dictation (`src/components/dictation/`): `DictationPlayerStudio.tsx`, `AudioUploadModal.tsx`, `ManualTranscriptModal.tsx`, `TranscriptOutlineDrawer.tsx`, `studio/{DictationHeaderBar,DictationTypingArea,DictationTranscriptDrawer,dictation-studio-types,useVietsubPipeline,useYouTubeDictationPlayer}.ts(x)`
  - Games (`src/components/game/`): `MatchRushGame.tsx`, `WordBombGame.tsx`, `WordScrambleGame.tsx`, `WordleVocabGame.tsx`, `VocabBossBattleGame.tsx`, `GameReviewStrip.tsx`, `air-combat-renderer.ts`, `cartoon-art.ts`
- **Zustand Slices:** `src/store/slices/dictationSlice.ts`, `src/store/slices/vocabSlice.ts`
- **Key E2E Selectors:** `lesson-card`, `vocab-practice-game`

---

## 7. Community Chat & Teacher / CLB Portal

- **Entry Components (`src/components/`):**
  - `ChatView.tsx`, `TeacherClubPortal.tsx`
- **Sub-Components (`src/components/chat/`):**
  - `ChatComposer.tsx`, `FriendsModal.tsx`, `NewConversationModal.tsx`, `ChatSafetyModals.tsx`, `AdminChatReportsPanel.tsx`, `chat-formatters.ts`
- **Key E2E Selectors:** `chat-view`, `friends-modal`, `open-friends-modal-btn`, `new-conversation-modal`, `open-new-chat-btn`

---

## 8. Admin Portal

- **Entry Component (`src/components/`):**
  - `AdminPortalShell.tsx` *(ceiling `< 1,200` lines)*
- **Sub-Components (`src/components/admin/`):**
  - Shell & Modals: `AdminShellChrome.tsx`, `AdminCommercialCockpit.tsx`, `AdminGlobalSearchModal.tsx`, `AdminEditUserModal.tsx`, `AdminUserAccountModals.tsx`, `AdminTwoFactorModal.tsx`, `AdminReasonConfirmDialog.tsx`, `AdminAiPromptPanel.tsx`
  - Tabs (`admin/tabs/`): `AdminOverviewTab.tsx`, `AdminUsersTab.tsx`, `AdminUserInspectorModal.tsx`, `AdminAiKeysTab.tsx`, `AdminSystemTab.tsx`, `AdminSystemConfigTab.tsx`, `AdminTelemetryTab.tsx`, `AdminDatabaseTab.tsx`, `admin-types.ts`
  - Commercial (`admin/commercial/`): `CommercialRevenueTab.tsx`, `CommercialCouponsTab.tsx`, `CommercialWaitlistTab.tsx`, `CommercialFeedbackTab.tsx`, `commercial-shared.ts`
- **Key E2E Selectors:** `admin-portal`

---

## 9. Design System, Shared Labels & Store

- **Design System (`src/components/ui/` + `src/components/`):**
  - Primitives: `Button.tsx`, `Card.tsx`, `Badge.tsx`, `Modal.tsx`, `FormControls.tsx`, `Accordion.tsx`, `BrandLogo.tsx`, `PageLayout.tsx`, `PaginationBar.tsx`, `StateDisplay.tsx`, `ToastBanner.tsx`, `index.ts`
  - Feedback/Dialogs: `ConfirmDialog.tsx`, `LoadingSkeleton.tsx`
- **Shared Vietnamese Domain Labels:** `src/lib/ui-labels-vi.ts` *(SSOT for `PreferredStudyMode`, `PrioritySkillFocus`, `WordType` labels)*
- **Zustand Store (`src/store/`):**
  - Root store: `useWordNestStore.ts` · Secret storage: `secret-storage.ts`
  - Slices (`src/store/slices/`): `types.ts`, `uiSlice.ts`, `settingsSlice.ts`, `vocabSlice.ts`, `examSlice.ts`, `dictationSlice.ts`, `roadmapSlice.ts`
