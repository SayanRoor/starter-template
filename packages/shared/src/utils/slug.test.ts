import { describe, expect, it } from 'vitest';
import { ensureUniqueSlug, generateSlug } from './slug';

describe('generateSlug', () => {
  it('converts basic title to slug', () => {
    expect(generateSlug('Hello World')).toBe('hello-world');
  });

  it('handles special characters', () => {
    expect(generateSlug('Café & Résumé!')).toBe('caf-rsum');
  });

  it('collapses multiple spaces and hyphens', () => {
    expect(generateSlug('too   many   spaces')).toBe('too-many-spaces');
    expect(generateSlug('too---many---hyphens')).toBe('too-many-hyphens');
  });

  it('trims leading and trailing hyphens', () => {
    expect(generateSlug(' -Hello- ')).toBe('hello');
  });

  it('handles underscores', () => {
    expect(generateSlug('snake_case_title')).toBe('snake-case-title');
  });

  it('handles empty string', () => {
    expect(generateSlug('')).toBe('');
  });

  it('handles string with only special characters', () => {
    expect(generateSlug('!!@@##$$')).toBe('');
  });

  it('preserves numbers', () => {
    expect(generateSlug('Top 10 Best Practices 2024')).toBe('top-10-best-practices-2024');
  });
});

describe('ensureUniqueSlug', () => {
  it('returns original slug when no conflicts', () => {
    expect(ensureUniqueSlug('hello-world', [])).toBe('hello-world');
  });

  it('returns original slug when existing slugs differ', () => {
    expect(ensureUniqueSlug('hello-world', ['foo', 'bar'])).toBe('hello-world');
  });

  it('appends -2 on first conflict', () => {
    expect(ensureUniqueSlug('hello-world', ['hello-world'])).toBe('hello-world-2');
  });

  it('increments counter for multiple conflicts', () => {
    expect(ensureUniqueSlug('hello-world', ['hello-world', 'hello-world-2', 'hello-world-3'])).toBe(
      'hello-world-4'
    );
  });

  it('skips gaps in numbering', () => {
    // If -2 exists but -3 doesn't, it should return -3 (not -4)
    expect(ensureUniqueSlug('hello-world', ['hello-world', 'hello-world-2'])).toBe('hello-world-3');
  });
});
