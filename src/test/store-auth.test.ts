import { describe, expect, it } from "vitest";
import { STORAGE_KEY, userStorageKey } from "@/lib/store";

describe("account storage keys", () => {
  it("keeps each account separate from other accounts and legacy local data", () => {
    const firstUserKey = userStorageKey("user-one");
    const secondUserKey = userStorageKey("user-two");

    expect(firstUserKey).not.toBe(secondUserKey);
    expect(firstUserKey).not.toBe(STORAGE_KEY);
    expect(secondUserKey).not.toBe(STORAGE_KEY);
  });
});
