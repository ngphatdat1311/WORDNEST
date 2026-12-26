'use client';

import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

let scrollLockCount = 0;
let savedBodyOverflow = '';
const activeDialogStack: HTMLElement[] = [];

interface EscapeStackEntry {
  id: symbol;
  onEscape: () => void;
}

const escapeStack: EscapeStackEntry[] = [];
let escapeListenerAttached = false;

function handleGlobalEscapeKey(e: KeyboardEvent): void {
  if (e.key !== 'Escape' || escapeStack.length === 0) return;
  const top = escapeStack[escapeStack.length - 1];
  if (!top) return;
  e.preventDefault();
  e.stopPropagation();
  e.stopImmediatePropagation();
  top.onEscape();
}

function ensureEscapeListener(): void {
  if (escapeListenerAttached || typeof window === 'undefined') return;
  window.addEventListener('keydown', handleGlobalEscapeKey, true);
  escapeListenerAttached = true;
}

function releaseEscapeListenerIfEmpty(): void {
  if (!escapeListenerAttached || escapeStack.length > 0 || typeof window === 'undefined') return;
  window.removeEventListener('keydown', handleGlobalEscapeKey, true);
  escapeListenerAttached = false;
}

/**
 * Registers an Escape handler on a LIFO modal stack (capture-phase window listener).
 * Only the topmost modal closes on Escape, calling stopImmediatePropagation() so parent modals stay open.
 */
export function registerModalEscapeHandler(onEscape: () => void): () => void {
  const id = Symbol('modal-escape');
  escapeStack.push({ id, onEscape });
  ensureEscapeListener();
  return () => {
    const idx = escapeStack.findIndex((entry) => entry.id === id);
    if (idx !== -1) {
      escapeStack.splice(idx, 1);
    }
    releaseEscapeListenerIfEmpty();
  };
}

/**
 * Hook wrapper for nested modal Escape stacking.
 * Keeps stack order stable across re-renders while always invoking the latest `onEscape`.
 */
export function useModalEscape(active: boolean, onEscape: () => void): void {
  const onEscapeRef = useRef(onEscape);
  useEffect(() => {
    onEscapeRef.current = onEscape;
  }, [onEscape]);

  useEffect(() => {
    if (!active) return;
    return registerModalEscapeHandler(() => onEscapeRef.current());
  }, [active]);
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const nodes = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return nodes.filter((el) => {
    if (el.hasAttribute('disabled') || el.getAttribute('aria-hidden') === 'true') return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    return true;
  });
}

/**
 * Provides accessible modal dialog behavior:
 * - Reference-counted body scroll lock (safe for nested modals)
 * - Focus trap for Tab / Shift+Tab scoped to the topmost dialog
 * - Moves initial focus inside the dialog if not already inside
 * - Restores focus to the triggering element on close
 */
export function useDialogA11y(open: boolean, dialogRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (!open || typeof document === 'undefined') return;

    const dialogEl = dialogRef.current;
    if (!dialogEl) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (scrollLockCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    scrollLockCount += 1;
    activeDialogStack.push(dialogEl);

    // Move focus inside dialog if autoFocus hasn't already placed focus inside
    const rafId = window.requestAnimationFrame(() => {
      if (!dialogEl.isConnected) return;
      if (!dialogEl.contains(document.activeElement)) {
        const focusables = getFocusableElements(dialogEl);
        if (focusables.length > 0) {
          focusables[0].focus({ preventScroll: true });
        } else {
          if (!dialogEl.hasAttribute('tabindex')) {
            dialogEl.setAttribute('tabindex', '-1');
          }
          dialogEl.focus({ preventScroll: true });
        }
      }
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      // Only the topmost open dialog traps Tab
      if (activeDialogStack[activeDialogStack.length - 1] !== dialogEl) return;

      const focusables = getFocusableElements(dialogEl);
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (e.shiftKey) {
        if (!active || !dialogEl.contains(active) || active === first) {
          e.preventDefault();
          last.focus();
        }
      } else if (!active || !dialogEl.contains(active) || active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('keydown', onKeyDown, true);

      const idx = activeDialogStack.lastIndexOf(dialogEl);
      if (idx !== -1) {
        activeDialogStack.splice(idx, 1);
      }

      scrollLockCount = Math.max(0, scrollLockCount - 1);
      if (scrollLockCount === 0) {
        document.body.style.overflow = savedBodyOverflow;
      }

      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [open, dialogRef]);
}
