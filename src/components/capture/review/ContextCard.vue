<script setup lang="ts">
// 01 문제 맥락 — 수집 내용을 하나의 마크다운 본문으로 렌더(안 A). 직접 수정 시 '반영 본문 수정됨' 표시.
import { computed } from 'vue'
import CaptureBodyRenderer from './CaptureBodyRenderer.vue'
import { defaultBody } from '@/composables/useCaptureReview'
import type { CaptureReview } from '@/composables/useCaptureReview'
import type { CaptureContent, CaptureDetail } from '@/types/capture'

const props = defineProps<{ review: CaptureReview; detail: CaptureDetail }>()
const emit = defineEmits<{ edit: []; original: [] }>()

const content = computed<CaptureContent>(() => props.detail.capture.content)
const modified = computed(() => props.review.draft.body !== defaultBody(content.value))
</script>

<template>
  <section class="section" id="context">
    <div class="section-head">
      <h3><span class="num">01</span>문제 맥락</h3>
      <button type="button" class="edit-link" @click="emit('edit')">Edit</button>
    </div>

    <div v-if="modified" class="row between" style="margin-bottom: 15px">
      <span class="badge green">반영 본문 수정됨</span>
      <button type="button" class="text-btn" @click="emit('original')">수집 원본 보기</button>
    </div>
    <CaptureBodyRenderer :body="review.draft.body" :snippets="content.snippets" :artifacts="detail.artifacts" />
  </section>
</template>
