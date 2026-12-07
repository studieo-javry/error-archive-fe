<script setup lang="ts">
// 02 시도 기록 — 포함 선택·반영 상태(네이티브 텍스트 셀렉트)·인라인 수정(제목+본문).
import { reactive, ref } from 'vue'
import CapIcon from '@/components/capture/CapIcon.vue'
import MarkdownBody from '@/components/common/MarkdownBody.vue'
import { statusOf, stepBody } from '@/composables/useCaptureReview'
import { useCaptureToast } from '@/composables/useCaptureToast'
import type { CaptureReview } from '@/composables/useCaptureReview'
import type { CaptureAttempt, CaptureDetail, StepStatus } from '@/types/capture'
import { STEP_STATUS_LABELS } from '@/utils/captureLabels'

const props = defineProps<{ review: CaptureReview; detail: CaptureDetail }>()
const { toast } = useCaptureToast()

const STEP_OPTIONS = Object.entries(STEP_STATUS_LABELS) as [StepStatus, string][]

const ATTEMPT_TYPE_LABELS: Record<string, string> = {
  CODE_CHANGE: 'Code Change', CONFIG: 'Config', DEPENDENCY: 'Dependency',
  ENV: 'Environment', ROLLBACK: 'Rollback', INVESTIGATION: 'Investigation', OTHER: 'Other',
}
function typeLabel(t: string | null | undefined): string {
  return t ? ATTEMPT_TYPE_LABELS[t] ?? t : ''
}
function typeOptions(current: string): { value: string; label: string }[] {
  const keys = Object.keys(ATTEMPT_TYPE_LABELS)
  const opts = keys.map((k) => ({ value: k, label: ATTEMPT_TYPE_LABELS[k] }))
  if (current && !keys.includes(current)) opts.unshift({ value: current, label: current })
  return opts
}
// 유형·Insight: 사용자가 정정했으면 그 값(빈 문자열=없음), 아니면 캡처 원본.
function typeFor(id: string): string {
  return props.review.draft.stepEdits[id]?.attemptType ?? attempt(id)?.attemptType ?? ''
}
function insightFor(id: string): string {
  return props.review.draft.stepEdits[id]?.insight ?? attempt(id)?.detail.insight ?? ''
}

function attempt(id: string): CaptureAttempt | undefined {
  return props.review.attemptById.value.get(id)
}
function statusFor(id: string): StepStatus {
  const a = attempt(id)
  return props.review.draft.stepEdits[id]?.status ?? (a ? statusOf(a.result) : 'IN_PROGRESS')
}
function descFor(id: string): string {
  const a = attempt(id)
  return props.review.draft.stepEdits[id]?.body ?? (a ? stepBody(a) : '')
}
function selected(id: string): boolean {
  return props.review.draft.attempts.includes(id)
}
function fileName(fid: string): string {
  return props.detail.artifacts.find((f) => f.clientArtifactId === fid)?.fileName || fid
}
function edited(id: string): boolean {
  const e = props.review.draft.stepEdits[id]
  return !!(e && (e.title || e.body !== undefined || e.status || e.attemptType !== undefined || e.insight !== undefined))
}

function autoIncludeEvidence(ids: string[]) {
  const d = props.review.draft
  for (const fid of ids) {
    if (!d.artifactTouched.includes(fid) && !d.artifacts.includes(fid)) d.artifacts.push(fid)
  }
}
function toggle(id: string, checked: boolean) {
  const d = props.review.draft
  d.attempts = checked ? [...new Set([...d.attempts, id])] : d.attempts.filter((x) => x !== id)
  if (checked) autoIncludeEvidence(attempt(id)?.detail.evidenceRefs ?? [])
  d.dirty = true
}
function selectAll() {
  const d = props.review.draft
  d.attempts = [...d.order]
  autoIncludeEvidence(props.detail.attempts.flatMap((a) => a.detail.evidenceRefs))
  d.dirty = true
}
function selectNone() {
  props.review.draft.attempts = []
  props.review.draft.dirty = true
}
function setStatus(id: string, value: string) {
  props.review.draft.stepEdits[id] = { ...(props.review.draft.stepEdits[id] ?? {}), status: value as StepStatus }
  props.review.draft.dirty = true
}

// ── 인라인 수정(제목·본문) ──
const editingId = ref<string | null>(null)
const editTab = ref<'write' | 'preview'>('write')
const editForm = reactive({ title: '', body: '', attemptType: '', insight: '' })

function openEdit(id: string) {
  editForm.title = props.review.draft.stepEdits[id]?.title ?? attempt(id)?.detail.title ?? ''
  editForm.body = descFor(id)
  editForm.attemptType = typeFor(id)
  editForm.insight = insightFor(id)
  editTab.value = 'write'
  editingId.value = id
}
function saveEdit(id: string) {
  if (!editForm.title.trim()) { toast('제목을 입력해 주세요.'); return }
  if (/@(?:attach|snippet)\(/.test(editForm.body)) {
    toast('첨부 마커를 직접 넣지 말고 근거 파일에서 선택해 주세요.')
    return
  }
  props.review.draft.stepEdits[id] = {
    ...(props.review.draft.stepEdits[id] ?? {}),
    title: editForm.title.trim(),
    body: editForm.body,
    attemptType: editForm.attemptType,
    insight: editForm.insight,
  }
  props.review.draft.dirty = true
  editingId.value = null
}
function resetEdit(id: string) {
  delete props.review.draft.stepEdits[id]
  props.review.draft.dirty = true
  editingId.value = null
}
</script>

<template>
  <section class="section" id="attempts">
    <div class="section-head">
      <h3><span class="num">02</span>시도 기록 <span class="muted small">{{ review.draft.attempts.length }} / {{ detail.attempts.length }}</span></h3>
      <div class="row">
        <button type="button" class="text-btn" @click="selectAll">전체 포함</button>
        <button type="button" class="text-btn" @click="selectNone">전체 제외</button>
      </div>
    </div>
    <p class="small muted" style="margin-bottom: 16px">실패한 시도도 배운 점과 함께 남길 수 있어요. 선택한 순서대로 타임라인에 반영됩니다.</p>

    <div class="timeline">
      <div
        v-for="id in review.draft.order"
        :key="id"
        :id="`cap-step-${id}`"
        class="attempt"
        :class="{ exclude: !selected(id) }"
      >
        <div class="select-col">
          <input
            class="check"
            type="checkbox"
            :aria-label="`${attempt(id)?.detail.title} 포함`"
            :checked="selected(id)"
            @change="toggle(id, ($event.target as HTMLInputElement).checked)"
          />
        </div>
        <div class="attempt-main">
          <span class="led" :class="statusFor(id)" />

          <template v-if="editingId !== id">
            <div class="attempt-head">
              <p class="attempt-title">{{ review.draft.stepEdits[id]?.title ?? attempt(id)?.detail.title }}</p>
              <span v-if="typeFor(id)" class="attempt-type">{{ typeLabel(typeFor(id)) }}</span>
            </div>

            <div class="attempt-desc">
              <MarkdownBody :content="descFor(id)" />
            </div>

            <div v-if="insightFor(id)" class="insight"><strong>Insight:</strong> {{ insightFor(id) }}</div>

            <div class="file-chips">
              <span
                v-for="fid in attempt(id)?.detail.evidenceRefs ?? []"
                :key="fid"
                class="file-chip"
                :style="!review.draft.artifacts.includes(fid) ? 'text-decoration: line-through; opacity: .6' : ''"
              ><CapIcon name="file" />{{ fileName(fid) }}</span>
            </div>

            <div class="attempt-footer">
              <span class="status-editor">
                <span class="status-editor-title">반영 상태</span>
                <label class="status-text-native" :class="statusFor(id)">
                  <span class="sr-only">{{ attempt(id)?.detail.title }} 반영 상태</span>
                  <select
                    :disabled="!selected(id)"
                    :value="statusFor(id)"
                    @change="setStatus(id, ($event.target as HTMLSelectElement).value)"
                  >
                    <option v-for="[k, label] in STEP_OPTIONS" :key="k" :value="k">{{ label }}</option>
                  </select>
                  <CapIcon name="down" />
                </label>
              </span>
              <span class="grow" />
              <span v-if="edited(id)" class="badge green">수정됨</span>
              <button type="button" class="edit-link" :disabled="!selected(id)" @click="openEdit(id)">Edit</button>
            </div>
          </template>

          <div v-else class="editor">
            <div class="editor-top"><strong>시도 수정</strong><button type="button" class="text-btn" @click="editingId = null">취소</button></div>
            <div class="ed-field">
              <div class="ed-label">제목</div>
              <input v-model="editForm.title" class="ed-input ed-title" maxlength="200" />
            </div>
            <div class="ed-field">
              <div class="ed-label">수행 <span class="opt">무엇을 했는지 · 마크다운(```코드```)</span></div>
              <div class="ed-md">
                <div class="ed-tabs">
                  <button type="button" :class="{ active: editTab === 'write' }" @click="editTab = 'write'">작성</button>
                  <button type="button" :class="{ active: editTab === 'preview' }" @click="editTab = 'preview'">미리보기</button>
                  <small>Markdown</small>
                </div>
                <textarea v-if="editTab === 'write'" v-model="editForm.body" class="ed-src" />
                <div v-else class="ed-prev"><MarkdownBody :content="editForm.body" /></div>
              </div>
            </div>
            <div class="ed-field">
              <div class="ed-label">유형 <span class="opt">선택</span></div>
              <select v-model="editForm.attemptType" class="vinp">
                <option value="">미지정</option>
                <option v-for="o in typeOptions(editForm.attemptType)" :key="o.value" :value="o.value">{{ o.label }}</option>
              </select>
            </div>
            <div class="ed-field">
              <div class="ed-label">Insight <span class="opt">선택 · 핵심 한 줄(최대 500자)</span></div>
              <textarea v-model="editForm.insight" class="vinp" maxlength="500" style="min-height: 70px" />
            </div>
            <p class="small muted" style="margin-top: 10px">첨부는 근거 파일에서 포함 여부를 바꿔 주세요.</p>
            <div class="ed-foot">
              <button type="button" class="text-btn ghost-left" @click="resetEdit(id)">원본으로 되돌리기</button>
              <button type="button" class="btn small" @click="editingId = null">취소</button>
              <button type="button" class="btn primary small" @click="saveEdit(id)">저장</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
