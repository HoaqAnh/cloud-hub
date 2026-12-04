// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { createAccountPreference } from './account-preference'

it('reads the existing plain-text preference and restores a new selection on reload', () => {
  localStorage.setItem('cloudhub:selected-account', 'saved')
  const store = createAccountPreference(localStorage)
  expect(store.getState().selectedId).toBe('saved')
  store.getState().select('chosen')
  expect(createAccountPreference(localStorage).getState().selectedId).toBe('chosen')
})
