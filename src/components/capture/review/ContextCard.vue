<script setup lang="ts">
// 01 문제 맥락 — 수집 내용을 하나의 마크다운 본문으로 렌더(안 A). 수정은 인라인 에디터(제목+본문).
import { computed, reactive, ref } from 'vue'
import CaptureBodyRenderer from './CaptureBodyRenderer.vue'
import { defaultBody } from '@/composables/useCaptureReview'
import { useCaptureToast } from '@/composables/useCaptureToast'
import type { CaptureReview } from '@/composables/useCaptureReview'
import type { CaptureContent, CaptureDetail } from '@/types/capture'

const props = defineProps<{ review: CaptureReview; detail: CaptureDetail }>()
const emit = defineEmits<{ original: [] }>()
const { toast } = useCaptureToast()

const content = computed<CaptureContent>(() => props.detail.capture.content)
const modified = computed(() => props.review.draft.body !== defaultBody(content.value))

const editing = ref(false)
const tab = ref<'write' | 'preview'>('write')
const form = reactive({ title: '', body: '' })

function open() {
  form.title = props.review.draft.title
  form.body = props.review.draft.body
  tab.value = 'write'
  editing.value = true
}
function save() {
  if (!form.title.trim()) { toast('제목을 입력해 주세요.'); return }
  props.review.draft.title = form.title.trim()
  props.review.draft.body = form.body
  props.review.draft.dirty = true
  editing.value = false
}
function resetOriginal() {
  props.review.draft.title = props.detail.capture.title ?? ''
  props.review.draft.body = defaultBody(content.value)
  props.review.draft.dirty = true
  editing.value = false
}
</script>

<template>
  <section class="section" id="context">
    <div class="section-head">
      <h3><span class="num">01</span>문제 맥락</h3>
      <button v-if="!editing" type="button" class="edit-link" @click="open">Edit</button>
    </div>

    <template v-if="!editing">
      <div v-if="modified" class="row between" style="margin-bottom: 15px">
        <span class="badge green">반영 본문 수정됨</span>
        <button type="button" class="text-btn" @click="emit('original')">수집 원본 보기</button>
      </div>
      <CaptureBodyRenderer :body="review.draft.body" :snippets="content.snippets" :artifacts="detail.artifacts" />
    </template>

    <div v-else class="editor">
      <div class="editor-top"><strong>본문 편집</strong><button type="button" class="text-btn" @click="editing = false">취소</button></div>
      <div class="ed-field">
        <div class="ed-label">제목</div>
        <input v-model="form.title" class="ed-input ed-title" maxlength="200" />
      </div>
      <div class="ed-field">
        <div class="ed-label">본문 <span class="opt">마크다운 · 하나의 필드 (재현·환경도 여기 ## 섹션)</span></div>
        <div class="ed-md">
          <div class="ed-tabs">
            <button type="button" :class="{ active: tab === 'write' }" @click="tab = 'write'">작성</button>
            <button type="button" :class="{ active: tab === 'preview' }" @click="tab = 'preview'">미리보기</button>
            <small>Markdown</small>
          </div>
          <textarea v-if="tab === 'write'" v-model="form.body" class="ed-src" />
          <div v-else class="ed-prev"><CaptureBodyRenderer :body="form.body" :snippets="content.snippets" :artifacts="detail.artifacts" /></div>
        </div>
      </div>
      <div class="ed-foot">
        <button type="button" class="text-btn ghost-left" @click="resetOriginal">원본으로 되돌리기</button>
        <button type="button" class="btn small" @click="editing = false">취소</button>
        <button type="button" class="btn primary small" @click="save">저장</button>
      </div>
    </div>
  </section>
</template>
