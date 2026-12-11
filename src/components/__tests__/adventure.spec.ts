import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import DeckEditor from '../DeckEditor.vue'
import i18n from '../../i18n'
for (const locale of ['en', 'de', 'ar'] as const) {
  it('renders a selectable team in ' + locale, async () => {
    i18n.global.locale.value = locale
    const wrapper = mount(DeckEditor, {
      props: { element: 'fire', playerLabel: '1', playerNum: 1 },
      global: { plugins: [i18n] },
    })
    expect(wrapper.get('h2').text()).toBe(i18n.global.t('build'))
    expect(wrapper.get('.poke-card img').attributes('src')).toContain('official-artwork')
    await wrapper.get('.action-btn:not(.ghost)').trigger('click')
    expect(wrapper.findAll('.selected')).toHaveLength(12)
    await wrapper.get('.confirm-btn').trigger('click')
    expect(wrapper.emitted('confirm')?.[0]?.[0]).toHaveLength(12)
    wrapper.unmount()
  })
}
