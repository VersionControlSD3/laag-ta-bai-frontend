export type PasswordRule = readonly [label: string, valid: boolean]

export type PasswordRuleLabels = { length: string; upper: string; number: string }

export type PasswordErrorMessages = {
  tooShort: string
  needUpperAndDigit: string
  needUpper: string
  needDigit: string
}

const RULE_LABELS: PasswordRuleLabels = {
  length: 'At least 8 characters',
  upper: 'One uppercase letter',
  number: 'One number',
}

const ERROR_MESSAGES: PasswordErrorMessages = {
  tooShort: 'Use at least 8 characters.',
  needUpperAndDigit: 'Include at least one uppercase letter and one digit.',
  needUpper: 'Include at least one uppercase letter.',
  needDigit: 'Include at least one digit.',
}

/** Shared password strength rules used by both sign-up and password reset. Pass `labels` from `useT()`. */
export function getPasswordRules(password: string, labels: PasswordRuleLabels = RULE_LABELS): readonly PasswordRule[] {
  return [
    [labels.length, password.length >= 8],
    [labels.upper, /[A-Z]/.test(password)],
    [labels.number, /\d/.test(password)],
  ]
}

export function passwordValidationError(
  password: string,
  messages: PasswordErrorMessages = ERROR_MESSAGES,
): string | null {
  const [[, hasLength], [, hasUpper], [, hasDigit]] = getPasswordRules(password)
  if (!hasLength) return messages.tooShort
  if (!hasUpper && !hasDigit) return messages.needUpperAndDigit
  if (!hasUpper) return messages.needUpper
  if (!hasDigit) return messages.needDigit
  return null
}
