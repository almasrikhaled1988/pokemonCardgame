<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Card } from '../types'
import { getPokemonImageUrl, getPokemonSpriteUrl } from '../utils/pokemonImages'
import AdventureIcon from './AdventureIcon.vue'
const props = defineProps<{ card: Card }>()
const sources = computed(() =>
  props.card.type === 'pokemon'
    ? [getPokemonImageUrl(props.card.name, props.card.stage), getPokemonSpriteUrl(props.card.name)]
    : [],
)
const index = ref(0)
watch(sources, () => (index.value = 0))
</script>
<template>
  <img v-if="sources[index]" :src="sources[index]" :alt="card.name" draggable="false" @error="index++" />
  <AdventureIcon v-else :name="card.element || 'cards'" />
</template>
