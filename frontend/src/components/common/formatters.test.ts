import { describe, it, expect } from 'vitest';
import { formatCurrency, formatDate, formatDateTime, formatNumber } from './formatters';
import { normalizeFleetStatus } from '../../types/fleet';

describe('formatters', () => {
  it('formatNumber formats numbers using tr-TR grouping', () => {
    expect(formatNumber(null)).toBe('0');
    expect(formatNumber(16459)).toBe('16.459');
  });

  it('formatCurrency handles null, zero and positive amounts in TRY', () => {
    expect(formatCurrency(null)).toBe('0,00 ₺');
    expect(formatCurrency(undefined)).toBe('0,00 ₺');
    const zeroStr = formatCurrency(0);
    expect(zeroStr).toContain('0,00');
    const amountStr = formatCurrency(12500.5);
    expect(amountStr).toContain('12.500,50');
  });

  it('formatDate formats ISO dates and handles empty or invalid strings safely', () => {
    expect(formatDate(null)).toBe('-');
    expect(formatDate('')).toBe('-');
    expect(formatDate('2026-11-25')).toBe('25.11.2026');
    expect(formatDate('not-a-date')).toBe('not-a-date');
  });

  it('formatDateTime formats ISO datetime strings and handles empty input', () => {
    expect(formatDateTime(undefined)).toBe('-');
    const formatted = formatDateTime('2026-11-25T14:30:00');
    expect(formatted).toContain('25.11.2026');
    expect(formatted).toContain('14:30');
  });
});

describe('normalizeFleetStatus', () => {
  it('normalizes Turkish status text to FleetStatusCode', () => {
    expect(normalizeFleetStatus(undefined)).toBe('GARAJDA');
    expect(normalizeFleetStatus('Görevde')).toBe('GOREVDE');
    expect(normalizeFleetStatus('Bakımda / Servis')).toBe('BAKIMDA');
    expect(normalizeFleetStatus('Arızalı')).toBe('ARIZALI');
    expect(normalizeFleetStatus('Garajda Bekliyor')).toBe('GARAJDA');
  });
});
