export interface PasswordRules {
  length: boolean;
  uppercase: boolean;
  lowercase: boolean;
  number: boolean;
  special: boolean;
  matching: boolean;
}

export function passwordRules(password: string, confirmation: string): PasswordRules {
  return {
    length: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /\d/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
    matching: password.length > 0 && password === confirmation,
  };
}

export function isPasswordValid(rules: PasswordRules): boolean {
  return Object.values(rules).every(Boolean);
}
