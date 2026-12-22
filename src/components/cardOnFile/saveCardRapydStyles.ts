/**
 * Rapyd chooses its layout from the browser's user agent: its form is inset 15px on each side on a
 * phone and 60px elsewhere, with different blank areas above and below. The toolkit option
 * `mobile_view` pins the phone layout everywhere (measured with and without a phone user agent,
 * touch and pixel ratio 2 and 3, at iframe widths 322 and 442), so these numbers hold on every
 * device. The iframe bleeds by the inset and is clipped back to the content box.
 */
export const RAPYD_FORM_INSET = 15;
/** The blank above the first field and below the Save Card row, in Rapyd's phone layout. */
export const RAPYD_BLANK_ABOVE = 16; // the label starts about 17px down, so none of it is cut
export const RAPYD_BLANK_BELOW = 30;
/**
 * Rapyd's 3DS simulator (its test environment) ignores `mobile_view` and picks its own layout from
 * the user agent, so its inset, blank above its content and content height follow the user agent.
 * Measured with and without a phone user agent at iframe widths 322 and 442.
 */
const SIMULATOR = {
  phone: { inset: 15, blankAbove: 66, height: 384 },
  other: { inset: 60, blankAbove: 86, height: 400 },
};

const PHONE_USER_AGENT = /Android|iPhone|iPad|iPod|Mobi/i;

/** The rules for the toolkit's iframe, which lives in the host page's light DOM. */
export function rapydHostCss(containerId: string): string {
  const id = `#${containerId}`;
  const sim = PHONE_USER_AGENT.test(navigator.userAgent) ? SIMULATOR.phone : SIMULATOR.other;
  return [
    `${id} iframe{min-width:0!important;min-height:0!important;width:calc(100% + ${RAPYD_FORM_INSET * 2}px)!important;max-width:none!important;margin:-${RAPYD_BLANK_ABOVE}px 0 0 -${RAPYD_FORM_INSET}px!important;border:0!important;box-sizing:border-box!important;}`,
    `${id}.atoa-3ds-sim iframe{height:${sim.height}px!important;width:calc(100% + ${sim.inset * 2}px)!important;margin:-${sim.blankAbove}px 0 0 -${sim.inset}px!important;}`,
    // A real bank 3DS page: the full pane width, no bleed, and only the toolkit container scrolls sideways.
    // Narrow phones: the simulator's content (318px) is wider than the 280px column, so the frame
    // takes the sheet's full width; SaveCardRapyd.vue widens its clip box by the same 20px each side.
    `@media (max-width:359px){${id}.atoa-3ds-sim iframe{width:100%!important;margin-left:0!important;}}`,
    `${id}.atoa-3ds-bank{overflow-x:auto;}`,
    `${id}.atoa-3ds-bank iframe{width:100%!important;margin:0!important;min-height:60vh!important;background:#fff!important;}`,
  ].join("");
}
