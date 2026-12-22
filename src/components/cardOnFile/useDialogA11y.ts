import { onBeforeUnmount, onMounted, type Ref } from "vue";

const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), slot';

/**
 * Keeps keyboard focus inside the dialog: focus moves in on open, Tab wraps, Escape runs
 * `onEscape`, and focus that escapes to the host page is pulled back. The SDK restores focus
 * to the opener when it removes the dialog.
 */
export function useDialogA11y(
  root: Ref<HTMLElement | null>,
  onEscape: () => void,
  /** The element Tab is confined to while a confirmation is open; defaults to the dialog. */
  scope?: () => HTMLElement | null,
) {
  const shadow = () => root.value?.getRootNode() as ShadowRoot | undefined;

  function focusables(): HTMLElement[] {
    const container = scope?.() ?? root.value;
    if (!container) return [];
    const found: HTMLElement[] = [];
    container.querySelectorAll<HTMLElement>(FOCUSABLE).forEach((element) => {
      if (element instanceof HTMLSlotElement) {
        const frame = element
          .assignedElements({ flatten: true })
          .map((assigned) => assigned.querySelector("iframe"))
          .find(Boolean);
        if (frame) found.push(frame);
      } else if (element.getClientRects().length > 0) {
        found.push(element);
      }
    });
    return found;
  }

  function focusFirst() {
    focusables()[0]?.focus();
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onEscape();
      return;
    }
    if (event.key !== "Tab") return;
    const items = focusables();
    if (!items.length) return;
    const active = shadow()?.activeElement as HTMLElement | null;
    const index = active ? items.indexOf(active) : -1;
    const last = items.length - 1;
    if (event.shiftKey && index <= 0) {
      event.preventDefault();
      items[last].focus();
    } else if (!event.shiftKey && index === last) {
      event.preventDefault();
      items[0].focus();
    }
  }

  function onFocusIn(event: FocusEvent) {
    const host = shadow()?.host;
    const target = event.target as Node | null;
    if (!host || !target || host === target || host.contains(target)) return;
    focusFirst();
  }

  onMounted(() => {
    window.addEventListener("keydown", onKeydown, true);
    window.addEventListener("focusin", onFocusIn);
    // The dialog itself takes focus first, so a screen reader starts at the top and the first
    // Tab reaches the close button.
    root.value?.focus({ preventScroll: true });
  });

  onBeforeUnmount(() => {
    window.removeEventListener("keydown", onKeydown, true);
    window.removeEventListener("focusin", onFocusIn);
  });
}
