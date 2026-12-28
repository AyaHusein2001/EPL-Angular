/** The number in an `:id` URL parameter, or undefined if it cannot be one. For an `input()` `transform`. */
export function parseId(value: string | undefined): number | undefined {
  return /^[1-9]\d*$/.test(value ?? '') ? Number(value) : undefined;
}
