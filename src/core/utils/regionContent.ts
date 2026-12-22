import type { CountryProfile } from "@/core/services/CountryService";

export const UK_LEGAL_FOOTER =
  "©{year} Atoa Payments Limited. All rights reserved. Atoa Payments Limited is authorised by the Financial Conduct Authority under the Payment Services Regulations 2017 as an Authorised Payment Institution to provide account information services and payment initiation services (FRN #1007647). Card payment services are provided by Rapyd Payments Limited which is authorised by the FCA (FRN: 900688). All logos and trademarks are property of their respective owners.";

export const UK_CARD_STORAGE_ENTITY = "Rapyd Payments Limited";

export function legalFooter(
  country: CountryProfile | undefined,
  year: number,
): string {
  const template = country?.text?.legalFooter ?? UK_LEGAL_FOOTER;
  return template.replace("{year}", String(year));
}

export function cardStorageEntity(country: CountryProfile | undefined): string {
  return country?.text?.cardStorageEntity || UK_CARD_STORAGE_ENTITY;
}
