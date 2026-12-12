import { describe, expect, it } from 'vitest'
import { createInstance } from 'i18next'
import { resources } from '@cloudhub/i18n'
import { initialLocale } from './i18n'

function translationKeys(catalog: Record<string, Record<string, string>>): string[] {
  return Object.entries(catalog).flatMap(([group, messages]) => {
    expect(group).not.toContain('.')
    expect(messages).toBeTypeOf('object')
    expect(messages).not.toBeNull()
    expect(Array.isArray(messages)).toBe(false)
    expect(Object.keys(messages).length).toBeGreaterThan(0)
    return Object.entries(messages).map(([key, value]) => {
      expect(key).not.toContain('.')
      expect(value).toBeTypeOf('string')
      return `${group}.${key}`
    })
  })
}

describe('shared translations', () => {
  it('keeps matching keys at exactly two levels', () => {
    expect(translationKeys(resources.en.translation).sort()).toEqual(translationKeys(resources.vi.translation).sort())
  })

  it('keeps the stored language or detects Vietnamese browser locales', () => {
    expect(initialLocale(null, 'vi-VN')).toBe('vi')
    expect(initialLocale(null, 'fr-FR')).toBe('en')
    expect(initialLocale('en', 'vi-VN')).toBe('en')
  })

  it('translates, pluralizes and falls back through i18next', async () => {
    const i18n = createInstance()
    await i18n.init({ resources, lng: 'vi', fallbackLng: 'en' })
    expect(i18n.t('dashboard.title')).toBe('Tổng quan')
    expect(i18n.t('search.filterByProvider')).toBe('Lọc theo dịch vụ')
    expect(i18n.t('search.resultCount', { count: 2 })).toBe('2 kết quả')
    expect(i18n.t('search.resultCount', { count: 1, lng: 'en' })).toBe('1 result')
    expect(i18n.t('search.resultCount', { count: 2, lng: 'en' })).toBe('2 results')
    i18n.removeResourceBundle('vi', 'translation')
    expect(i18n.t('dashboard.title')).toBe('Overview')
  })
})
