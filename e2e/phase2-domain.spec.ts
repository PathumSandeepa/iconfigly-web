import { test, expect } from "@playwright/test";
import {
  formatErrorMessage,
  isApiProblemError,
  isSeparationOfDutiesError,
} from "../src/domain/shared/error";

test.describe("Phase 2 Domain Helpers Unit Tests", () => {
  test("isApiProblemError identifies RFC 9457 payloads", () => {
    expect(
      isApiProblemError({
        title: "Forbidden",
        status: 403,
        code: "SEPARATION_OF_DUTIES",
        detail: "Separation of duties prohibits self-approval",
      })
    ).toBe(true);
    expect(isApiProblemError(new Error("boom"))).toBe(false);
    expect(isApiProblemError(null)).toBe(false);
  });

  test("isSeparationOfDutiesError detects SoD code and 403 fallback detail", () => {
    expect(
      isSeparationOfDutiesError({
        title: "Forbidden",
        status: 403,
        code: "SEPARATION_OF_DUTIES",
        detail: "Cannot approve own request",
      })
    ).toBe(true);
    expect(
      isSeparationOfDutiesError({
        title: "Forbidden",
        status: 403,
        detail: "separation of duties violation",
      })
    ).toBe(true);
    expect(
      isSeparationOfDutiesError({
        title: "Not Found",
        status: 404,
        detail: "missing",
      })
    ).toBe(false);
  });

  test("formatErrorMessage includes validation field details when present", () => {
    const msg = formatErrorMessage(
      {
        title: "Validation Failed",
        status: 422,
        detail: "invalid secret URI",
        fields: { secret_uri: "must start with openbao://" },
      },
      "Fallback"
    );
    expect(msg).toBe("invalid secret URI (secret_uri: must start with openbao://)");
    expect(formatErrorMessage("unknown", "Fallback")).toBe("Fallback");
  });
});
