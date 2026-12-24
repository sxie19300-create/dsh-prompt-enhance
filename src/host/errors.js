/** Error type whose message is safe to show in the plugin UI. */
export class EnhanceError extends Error {
  /**
   * @param {string} code - stable machine code.
   * @param {string} message - actionable message for the user.
   * @param {number} status - HTTP status used by the plugin route.
   */
  constructor(code, message, status = 400) {
    super(message)
    this.name = 'EnhanceError'
    this.code = code
    this.status = status
  }
}

/** Extract a stable code from DSH service errors without importing optional packages. */
export function codeOf(error) {
  if (error && typeof error === 'object' && typeof error.code === 'string') return error.code
  if (error && typeof error === 'object' && typeof error.code === 'number') return String(error.code)
  return undefined
}
