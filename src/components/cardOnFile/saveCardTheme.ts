import type MerchantThemeDetails from "@/core/types/MerchantThemeDetails";

const HEX_COLOUR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/**
 * The merchant's custom checkout colours, as the payment dialog uses them. Colours come from the
 * server but end up in CSS and in the card form's options, so anything that is not a plain hex
 * colour is dropped and the Atoa defaults stay.
 */
export function sanitiseTheme(theme?: MerchantThemeDetails | null): MerchantThemeDetails | undefined {
  const colorCode = theme?.colorCode?.trim();
  if (!colorCode || !HEX_COLOUR.test(colorCode)) return undefined;
  const foreground = theme?.foregroundColor?.trim();
  return {
    colorCode,
    foregroundColor: foreground && HEX_COLOUR.test(foreground) ? foreground : "#ffffff",
  };
}
