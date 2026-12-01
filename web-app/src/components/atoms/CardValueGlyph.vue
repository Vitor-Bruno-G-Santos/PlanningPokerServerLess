<script setup lang="ts">
interface Props {
  value: string | null | undefined;
  iconSize?: number;
}

withDefaults(defineProps<Props>(), {
  iconSize: 18,
});
</script>

<template>
  <svg
    v-if="value === '☕'"
    :width="iconSize"
    :height="iconSize"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-label="Pausa para café"
  >
    <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
    <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
    <line x1="6" y1="2" x2="6" y2="4" />
    <line x1="10" y1="2" x2="10" y2="4" />
    <line x1="14" y1="2" x2="14" y2="4" />
  </svg>
  <span v-else>{{ value ?? '?' }}</span>
</template>
