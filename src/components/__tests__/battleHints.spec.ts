import { beforeEach, describe, it, expect } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useGameStore } from '../../stores/gameStore'
import { battleHint, playBlock } from '../../utils/battleHints'
import { createStarterPokemon, createStarterEnergy } from '../../utils/deckBuilder'

beforeEach(() => setActivePinia(createPinia()))
describe('battle guidance', () => {
  it('reflects bench, evolution targets and turn limits', () => {
    const { player1: p, player2: o } = useGameStore()
    const card = createStarterPokemon('fire')
    p.hand = [card]
    expect(battleHint(p, o).key).toBe('first')
    const evolution = { ...card, stage: 'stage1' as const, evolvesFrom: card.name }
    expect(playBlock(evolution, p, o)).toBe('needs')
    p.active = card
    p.bank = [card, card, card]
    expect(playBlock(card, p, o)).toBe('full')
    expect(playBlock(evolution, p, o)).toBe('')
    p.evolutionsThisTurn = 2
    expect(playBlock(evolution, p, o)).toBe('evoLimit')
  })
  it('explains energy and status without consuming a card', () => {
    const { player1: p, player2: o } = useGameStore()
    p.active = createStarterPokemon('water')
    o.active = createStarterPokemon('fire')
    expect(battleHint(p, o)).toEqual({ key: 'need', n: 1 })
    const energy = createStarterEnergy('water')
    p.hand = [energy]
    expect(battleHint(p, o).key).toBe('power')
    p.energyZone = [energy]
    p.energyAttachedThisTurn = true
    expect(playBlock(energy, p, o)).toBe('limit')
    expect(battleHint(p, o).key).toBe('ready')
    p.active.statusEffects = ['asleep']
    expect(battleHint(p, o).key).toBe('blocked')
    expect(p.hand).toHaveLength(1)
  })
})
