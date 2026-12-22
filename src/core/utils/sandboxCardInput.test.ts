/// <reference types="jest" />
import { cardholderNameForSubmit, cardNumberFromInput } from "./sandboxCardInput";

describe("sandbox card input", () => {
  it("keeps the spaces of a name typed one key at a time", () => {
    // The field's value after each key: nothing is trimmed while typing.
    let field = "";
    for (const key of "Test Person ") field += key;
    expect(field).toBe("Test Person ");
    expect(cardholderNameForSubmit(field)).toBe("Test Person");
    expect(cardholderNameForSubmit("  Ann   Marie  Smith ")).toBe("Ann Marie Smith");
  });

  it("formats a card number typed, deleted across a space, or pasted", () => {
    expect(cardNumberFromInput("4242")).toBe("4242");
    expect(cardNumberFromInput("42424")).toBe("4242 4");
    expect(cardNumberFromInput("4242 ")).toBe("4242");
    expect(cardNumberFromInput("4242 4242 4242 4242")).toBe("4242 4242 4242 4242");
    expect(cardNumberFromInput(" 4242-4242 4242.4242 99 ")).toBe("4242 4242 4242 4242 99");
  });
});
