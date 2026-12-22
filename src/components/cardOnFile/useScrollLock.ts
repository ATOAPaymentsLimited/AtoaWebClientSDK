import { onBeforeUnmount, onMounted } from "vue";

/**
 * Locks the host page's scroll while the save card dialog is open, without a layout shift from
 * the vanishing scrollbar, and puts every inline style back exactly as it was.
 */
export function useScrollLock() {
  const root = document.documentElement;
  const body = document.body;
  let saved: { rootOverflow: string; rootOverscroll: string; bodyPadding: string } | null = null;

  onMounted(() => {
    const scrollbar = window.innerWidth - root.clientWidth;
    saved = {
      rootOverflow: root.style.overflow,
      rootOverscroll: root.style.overscrollBehavior,
      bodyPadding: body.style.paddingInlineEnd,
    };
    if (scrollbar > 0) {
      const current = parseFloat(getComputedStyle(body).paddingInlineEnd) || 0;
      body.style.paddingInlineEnd = `${current + scrollbar}px`;
    }
    root.style.overflow = "hidden";
    root.style.overscrollBehavior = "contain";
  });

  onBeforeUnmount(() => {
    if (!saved) return;
    root.style.overflow = saved.rootOverflow;
    root.style.overscrollBehavior = saved.rootOverscroll;
    body.style.paddingInlineEnd = saved.bodyPadding;
    saved = null;
  });
}
