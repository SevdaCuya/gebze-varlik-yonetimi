import { describe, it, expect } from 'vitest';
import { resolveTheme } from './ThemeContext';

describe('ThemeContext helpers', () => {
  it('resolves explicit light and dark preferences directly', () => {
    expect(resolveTheme('light', 'dark')).toBe('light');
    expect(resolveTheme('dark', 'light')).toBe('dark');
  });

  it('follows system preference when theme is system', () => {
    expect(resolveTheme('system', 'dark')).toBe('dark');
    expect(resolveTheme('system', 'light')).toBe('light');
  });
});
