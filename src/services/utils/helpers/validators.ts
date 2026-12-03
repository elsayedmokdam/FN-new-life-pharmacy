import type { HttpResult } from "../http";

/** 24 hex chars: prevents Mongoose CastErrors before calling dynamic-id routes. */
export const isObjectId = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

export const invalidIdResult = (): HttpResult<never> => ({
  ok: false,
  error: { message: "Invalid id format", status: 400 },
});
