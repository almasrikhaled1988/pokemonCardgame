<script setup lang="ts">
defineProps<{ name: string }>()
</script>
<template>
  <svg
    viewBox="0 0 80 80"
    aria-hidden="true"
    fill="#fff"
    stroke="#203354"
    stroke-width="4"
    stroke-linejoin="round"
    stroke-linecap="round"
  >
    <g v-if="name === 'single'">
      <path d="M40 11v12M8 39v12M72 39v12" />
      <circle cx="40" cy="10" r="6" fill="#ff755f" />
      <rect x="14" y="20" width="52" height="46" rx="14" />
      <rect x="21" y="31" width="38" height="21" rx="9" fill="#203354" />
      <path stroke="#62f7ff" d="M31 38v6M49 38v6" />
      <path d="M36 58q4 4 8 0" />
    </g>
    <g v-else-if="name === 'local'">
      <g v-for="i in 2" :key="i" :transform="i === 2 ? 'translate(-25 8)' : ''">
        <path d="M34 59Q34 25 72 49L75 63H34Z" :fill="i === 1 ? '#ff8b79' : '#ffd447'" />
        <circle cx="54" cy="29" r="17" :fill="i === 1 ? '#ffcd96' : '#bc7553'" />
        <path d="M38 27q1-29 33-11l4 10z" :fill="i === 1 ? '#ff7162' : '#ffd447'" />
        <path d="M48 33h.2M60 33h.2" />
      </g>
    </g>
    <g v-else-if="name === 'online'">
      <circle cx="40" cy="40" r="31" fill="#63d5ff" />
      <path
        fill="#9ae969"
        d="M13 25l16-12 8 9-9 10 5 12-10 4-12-10zm47-6 10 21-12 6-10 19-9-16 7-14 11-2z"
      />
      <path d="M12 41Q-5 75 55 46Q89 26 66 23" fill="none" stroke="#fff" />
      <circle cx="62" cy="42" r="6" fill="#ffd447" />
    </g>
    <g v-else-if="name === 'fire'">
      <path fill="#ff6551" d="M40 72Q-3 68 21 24l7 13Q43 23 34 6q28 10 25 37l7-10Q80 66 40 72Z" />
      <path fill="#ffdf53" d="M41 71Q18 64 42 39Q63 67 41 71Z" />
    </g>
    <g v-else-if="name === 'water'">
      <path fill="#40bfff" d="M40 6Q89 68 40 72Q-9 68 40 6Z" />
      <path stroke="white" fill="none" d="M26 48q0 11 12 13" />
      <circle cx="64" cy="19" r="7" />
    </g>
    <g v-else-if="name === 'grass'">
      <path fill="#77db59" d="M18 60Q3 18 67 10Q75 75 18 60Z" />
      <path fill="none" d="M10 70l42-43M36 43V31M30 50h14" />
    </g>
    <path v-else-if="name === 'electric'" fill="#ffda38" d="M48 5L12 47h24l-5 28 38-45H45Z" />
    <g v-else-if="name === 'psychic'">
      <path fill="#c698ff" d="M38 5Q42 35 71 39Q42 44 38 73Q33 44 6 39Q33 35 38 5Z" />
      <path d="M59 13h12m-6-6v12M11 59h9m-4-4v9" />
    </g>
    <path
      v-else-if="name === 'fighting'"
      fill="#ff994c"
      d="M21 67l-3-15Q3 22 17 20l5 8Q18 7 32 14V27Q30 3 43 12l1 14Q46 6 57 19l2 15q15-9 10 8L56 66ZM22 54h36M60 34L42 39l7 8"
    />
    <g v-else-if="name === 'cup'">
      <path fill="#ffb530" d="M23 18H6Q7 44 30 43M57 18h17Q73 44 50 43M36 44h8v17l13 3v7H23v-7l13-3Z" />
      <path fill="#ffd447" d="M17 10h46Q61 52 40 52T17 10Z" />
      <path stroke="white" d="M29 19l3 13" />
    </g>
    <g v-else-if="name === 'sound' || name === 'mute'">
      <path d="M9 29H23L41 14v52L23 51H9Z" fill="#ffd447" />
      <path v-if="name === 'sound'" fill="none" d="M51 30q9 10 0 20M60 20q17 20 0 40" />
      <path v-else d="M53 32l16 16M69 32L53 48" />
    </g>
    <g v-else>
      <rect x="12" y="12" width="40" height="55" rx="6" transform="rotate(-15 32 40)" fill="#54bffb" />
      <rect x="28" y="12" width="40" height="55" rx="6" transform="rotate(12 48 40)" fill="#ffdb52" />
      <path d="M48 26l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" />
    </g>
  </svg>
</template>
