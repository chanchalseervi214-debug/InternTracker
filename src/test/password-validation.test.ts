import { describe, expect, it } from "vitest";
import { isPasswordValid, passwordRules } from "@/lib/password-validation";

describe("password validation", () => {
  it("accepts a password meeting every rule and matching confirmation", () => {
    const rules = passwordRules("Internship9!", "Internship9!");

    expect(isPasswordValid(rules)).toBe(true);
  });

  it("rejects passwords missing each required character class or minimum length", () => {
    for (const password of [
      "Short9!",
      "internship9!",
      "INTERNSHIP9!",
      "Internship!!",
      "Internship99",
    ]) {
      expect(isPasswordValid(passwordRules(password, password))).toBe(false);
    }
  });

  it("rejects confirmation that does not match", () => {
    expect(isPasswordValid(passwordRules("Internship9!", "Internship8!"))).toBe(false);
  });
});
