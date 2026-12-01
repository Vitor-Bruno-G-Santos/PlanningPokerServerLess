<script setup lang="ts">
import { onUnmounted, watch } from 'vue';

interface Props {
  open: boolean;
  title: string;
  tag?: string;
  variant?: 'default' | 'warning' | 'danger';
  closeOnBackdrop?: boolean;
  closeOnEsc?: boolean;
  maxWidth?: string;
  titleId?: string;
}

const props = withDefaults(defineProps<Props>(), {
  tag: '',
  variant: 'default',
  closeOnBackdrop: true,
  closeOnEsc: true,
  maxWidth: '440px',
  titleId: undefined,
});

const emit = defineEmits<{
  close: [];
}>();

const resolvedTitleId =
  props.titleId || `modal-title-${Math.random().toString(36).slice(2, 8)}`;

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.closeOnEsc) {
    emit('close');
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (typeof window === 'undefined') return;
    if (isOpen) {
      window.addEventListener('keydown', handleKeydown);
    } else {
      window.removeEventListener('keydown', handleKeydown);
    }
  },
  { immediate: true }
);

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleKeydown);
  }
});

function handleBackdropClick() {
  if (props.closeOnBackdrop) {
    emit('close');
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="base-modal-backdrop"
      @click.self="handleBackdropClick"
    >
      <div
        class="base-modal-dialog"
        :class="{
          'variant-warning': variant === 'warning',
          'variant-danger': variant === 'danger',
        }"
        :style="{ maxWidth }"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="resolvedTitleId"
      >
        <span
          v-if="tag"
          class="base-modal-tag"
          :class="variant"
        >
          {{ tag }}
        </span>

        <h3
          :id="resolvedTitleId"
          class="base-modal-title"
        >
          {{ title }}
        </h3>

        <div class="base-modal-body">
          <slot />
        </div>

        <div
          v-if="$slots.actions"
          class="base-modal-actions"
        >
          <slot name="actions" />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.base-modal-backdrop {
  position: fixed;
  inset: 0;
  background: var(--surface-overlay);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-M);
  z-index: 120;
}

.base-modal-dialog {
  width: 100%;
  background: var(--surface-card);
  border: 1px solid var(--border-card);
  border-radius: var(--radius-lg);
  padding: var(--space-L);
  box-shadow: var(--shadow-modal);
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.base-modal-dialog.variant-warning {
  border-color: var(--warning-border);
}

.base-modal-dialog.variant-danger {
  border-color: var(--danger-border);
}

.base-modal-tag {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  color: var(--secondary);
}

.base-modal-tag.warning {
  color: var(--warning);
}

.base-modal-tag.danger {
  color: var(--danger);
}

.base-modal-title {
  font-family: var(--font-display);
  font-size: 20px;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.25;
}

.base-modal-body {
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.5;
}

.base-modal-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--border-card);
}
</style>
