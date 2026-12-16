const symbols = "!@#$%^&*()_+-=[]{};'\":\\|<>?,./\x60~";

export const passwordRules = [
  { label: "At least 8 characters", meets: (value: string) => Array.from(value).length >= 8 },
  { label: "A lowercase letter", meets: (value: string) => /[a-z]/.test(value) },
  { label: "An uppercase letter", meets: (value: string) => /[A-Z]/.test(value) },
  { label: "A number", meets: (value: string) => /[0-9]/.test(value) },
  { label: "A symbol", meets: (value: string) => Array.from(value).some((character) => symbols.includes(character)) },
] as const;

export function meetsPasswordRules(value: string) {
  return passwordRules.every(({ meets }) => meets(value));
}
