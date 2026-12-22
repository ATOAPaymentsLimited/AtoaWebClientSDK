import { computed, onBeforeUnmount, onMounted, ref } from "vue";

/**
 * Sizes the fixed dialog layer from the visual viewport, so a host page that is wider than the
 * screen (which makes the layout viewport wider than what the customer sees) cannot push the
 * sheet's edges off screen. Without the API the layer simply fills the viewport.
 */
export function useVisualViewport() {
  const box = ref<{ left: number; top: number; width: number; height: number } | null>(null);

  const update = () => {
    const viewport = window.visualViewport;
    box.value = viewport
      ? {
          left: viewport.offsetLeft,
          top: viewport.offsetTop,
          width: viewport.width,
          height: viewport.height,
        }
      : null;
  };

  onMounted(() => {
    update();
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
  });

  onBeforeUnmount(() => {
    window.visualViewport?.removeEventListener("resize", update);
    window.visualViewport?.removeEventListener("scroll", update);
  });

  return computed(() =>
    box.value
      ? {
          left: `${box.value.left}px`,
          top: `${box.value.top}px`,
          width: `${box.value.width}px`,
          height: `${box.value.height}px`,
        }
      : undefined,
  );
}
