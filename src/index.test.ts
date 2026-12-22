/// <reference types="jest" />
/// <reference path="./types/vue-shim.d.ts" />
/// <reference path="./types/vite-shim.d.ts" />

jest.mock("vue", () => ({
  defineCustomElement: () =>
    class extends HTMLElement {
      static get observedAttributes() {
        return [];
      }
    },
}));
jest.mock("./dialog.vue", () => ({ __esModule: true, default: {} }));

import { AtoaWebSdk } from "./index";

const save = (extra: Record<string, unknown> = {}) =>
  ({ environment: "SANDBOX", mode: "SAVE_CARD", sessionId: "s1", ...extra }) as never;

describe("AtoaWebSdk", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("opens one save card dialog, ignores a second show, and reports another instance", () => {
    const errors: string[] = [];
    const a = new AtoaWebSdk(save());
    const b = new AtoaWebSdk(save({ onError: (e: { details?: { code?: string } }) => errors.push(e.details?.code ?? "") }));
    a.showSaveCardDialog();
    a.showSaveCardDialog();
    b.showSaveCardDialog();
    expect(document.querySelectorAll("atoa-pay-sdk-dialog")).toHaveLength(1);
    expect(errors).toEqual(["DIALOG_ALREADY_OPEN"]);
  });

  it("removes every dialog the instance created on dispose and refuses a later show", () => {
    const sdk = new AtoaWebSdk(save());
    sdk.showSaveCardDialog();
    sdk.dispose();
    expect(document.querySelectorAll("atoa-pay-sdk-dialog")).toHaveLength(0);
    expect(() => sdk.showSaveCardDialog()).toThrow("disposed");
  });

  it("keeps the two modes apart", () => {
    expect(() => new AtoaWebSdk(save()).showPaymentDialog()).toThrow("showSaveCardDialog");
    expect(() =>
      new AtoaWebSdk({ environment: "SANDBOX", paymentRequestId: "pr_1" } as never).showSaveCardDialog(),
    ).toThrow("requires mode SAVE_CARD");
  });

  it("opens the one-off payment dialog exactly as before and passes its options through", () => {
    const onClose = jest.fn();
    const sdk = new AtoaWebSdk({ environment: "SANDBOX", paymentRequestId: "pr_1", onClose } as never);
    sdk.showPaymentDialog();
    const element = document.querySelector("atoa-pay-sdk-dialog") as unknown as Record<string, unknown>;
    expect(element.paymentRequestId).toBe("pr_1");
    expect(element.mode).toBeUndefined();
    (element.onClose as (data?: unknown) => void)({ status: "COMPLETED" });
    expect(onClose).toHaveBeenCalledWith({ status: "COMPLETED" });
    expect(document.querySelectorAll("atoa-pay-sdk-dialog")).toHaveLength(0);
  });
});
