<script setup lang="ts">
import { useCaptureToast } from '@/composables/useCaptureToast'
import CapIcon from './CapIcon.vue'

const { message, action, runAction } = useCaptureToast()
</script>

<template>
  <Teleport to="body">
    <Transition name="cap-toast-fade">
      <div v-if="message" class="cap-toast" role="status" aria-live="polite">
        <CapIcon name="check" />{{ message }}
        <button v-if="action" type="button" class="cap-toast-undo" @click="runAction">{{ action.label }}</button>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.cap-toast-fade-enter-active,
.cap-toast-fade-leave-active { transition: opacity 0.2s, transform 0.2s; }
.cap-toast-fade-enter-from,
.cap-toast-fade-leave-to { opacity: 0; transform: translate(-50%, 8px); }
.cap-toast-undo {
  margin-left: 4px;
  border: 0;
  background: transparent;
  color: var(--accent);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  padding: 3px 8px;
  border-radius: 7px;
}
.cap-toast-undo:hover { background: color-mix(in srgb, var(--accent) 22%, transparent); }
</style>
