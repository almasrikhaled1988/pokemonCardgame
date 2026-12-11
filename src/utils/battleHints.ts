import type { Card, Player } from '../types'

export function playBlock(card: Card, player: Player, opponent: Player) {
  if (card.type === 'pokemon') {
    if (['stage1', 'stage2', 'VMAX'].includes(card.stage || '')) {
      if (player.evolutionsThisTurn >= 2) return 'evoLimit'
      if (![player.active, ...player.bank].some((c) => c && c.name === card.evolvesFrom)) return 'needs'
    } else if (player.active && player.bank.length >= 3) return 'full'
  }
  if (card.type === 'energy' && player.energyAttachedThisTurn) return 'limit'
  if (!player.active && ['Potion', 'Super Potion', 'Full Heal'].includes(card.name))
    return 'noActivePokemon'
  if (
    (card.name === 'Switch' && !player.bank.length) ||
    (card.name === 'Gust of Wind' && !opponent.bank.length)
  )
    return 'noBench'
  return ''
}

export function attackBlocked(player: Player) {
  return player.active?.statusEffects?.some((s) => s === 'paralyzed' || s === 'asleep')
}

export function battleHint(player: Player, opponent: Player) {
  const cards = player.hand.filter((c) => !playBlock(c, player, opponent))
  if (!player.active && cards.some((c) => c.type === 'pokemon')) return { key: 'first', type: 'pokemon' }
  const missing =
    Math.min(...(player.active?.attacks || []).map((a) => a.energyCost)) - player.energyZone.length
  if (!attackBlocked(player) && opponent.active && missing <= 0) return { key: 'ready' }
  if (cards.some((c) => c.type === 'energy')) return { key: 'power', type: 'energy' }
  if (attackBlocked(player)) return { key: 'blocked' }
  if (opponent.active && Number.isFinite(missing) && missing > 0) return { key: 'need', n: missing }
  return { key: cards.length ? 'chooseCard' : 'finish' }
}
