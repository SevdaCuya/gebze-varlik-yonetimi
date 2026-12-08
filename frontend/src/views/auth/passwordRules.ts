export interface PasswordRuleResult {
  id: string;
  label: string;
  passed: boolean;
}

/**
 * Kurumsal parola politikası 5 temel kuralını değerlendirir.
 */
export function evaluatePasswordRules(password: string): PasswordRuleResult[] {
  return [
    { id: 'length', label: 'En az 10 karakter uzunluğunda', passed: password.length >= 10 },
    { id: 'upper', label: 'En az 1 büyük harf (A-Z)', passed: /[A-ZÇĞİÖŞÜ]/.test(password) },
    { id: 'lower', label: 'En az 1 küçük harf (a-z)', passed: /[a-zçğıöşü]/.test(password) },
    { id: 'digit', label: 'En az 1 rakam (0-9)', passed: /\d/.test(password) },
    {
      id: 'special',
      label: 'En az 1 özel karakter (!@#$%^&*._- vb.)',
      passed: /[^A-Za-z0-9ÇĞİÖŞÜçğıöşü\s]/.test(password),
    },
  ];
}
