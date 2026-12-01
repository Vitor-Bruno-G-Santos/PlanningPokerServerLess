<script setup lang="ts">
interface Props {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'emerald';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  type?: 'button' | 'submit' | 'reset';
  fullWidth?: boolean;
}

withDefaults(defineProps<Props>(), {
  variant: 'primary',
  size: 'md',
  disabled: false,
  loading: false,
  type: 'button',
  fullWidth: false,
});
</script>

<template>
  <button
    :type="type"
    :disabled="disabled || loading"
    class="inline-flex items-center justify-center gap-2 font-medium transition-[color,background-color,border-color,opacity,transform] duration-150 cursor-pointer select-none disabled:opacity-50 disabled:pointer-events-none active:scale-[0.99]"
    style="border-radius: var(--radius-md);"
    :class="[
      fullWidth ? 'w-full' : '',
      size === 'sm' ? 'px-3 py-1.5 text-xs' : '',
      size === 'md' ? 'px-4 py-2 text-sm' : '',
      size === 'lg' ? 'px-5 py-3 text-sm font-semibold' : '',
      variant === 'primary' ? 'btn-ds-primary' : '',
      variant === 'secondary' || variant === 'emerald' ? 'btn-ds-secondary' : '',
      variant === 'outline' ? 'btn-ds-outline' : '',
      variant === 'ghost' ? 'btn-ds-ghost' : '',
      variant === 'danger' ? 'btn-ds-danger' : '',
    ]"
  >
    <span
      v-if="loading"
      class="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"
    />
    <slot />
  </button>
</template>

<style scoped>
.btn-ds-primary {
  background-color: var(--btn-primary-bg);
  color: var(--btn-primary-text);
  border: 1px solid var(--btn-primary-bg);
}
.btn-ds-primary:hover {
  opacity: 0.92;
}

.btn-ds-secondary {
  background-color: var(--btn-secondary-bg);
  color: var(--btn-secondary-text);
  border: 1px solid var(--btn-secondary-bg);
  font-weight: 600;
}
.btn-ds-secondary:hover {
  opacity: 0.9;
}

.btn-ds-outline {
  background-color: var(--surface-card);
  color: var(--text-primary);
  border: 1px solid var(--border-card);
}
.btn-ds-outline:hover {
  border-color: var(--secondary);
  background-color: var(--surface-subtle);
}

.btn-ds-ghost {
  background-color: transparent;
  color: var(--text-secondary);
  border: 1px solid transparent;
}
.btn-ds-ghost:hover {
  background-color: var(--surface-subtle);
  color: var(--text-primary);
}

.btn-ds-danger {
  background-color: var(--danger);
  color: #FFFFFF;
  border: 1px solid var(--danger);
}
.btn-ds-danger:hover {
  opacity: 0.92;
}
</style>
