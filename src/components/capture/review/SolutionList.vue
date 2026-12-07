<script setup lang="ts">
// 03 해결책 후보 — 포함 선택·연결 시도(클릭 시 해당 시도로 스크롤)·인라인 검증.
import CapIcon from '@/components/capture/CapIcon.vue'
import type { CaptureReview } from '@/composables/useCaptureReview'
import type { CaptureDetail, CaptureSolution, Verification } from '@/types/capture'
import { VERIFICATION_RESULT_LABELS } from '@/utils/captureLabels'

const props = defineProps<{ review: CaptureReview; detail: CaptureDetail }>()
const emit = defineEmits<{ 'edit-solution': [id: string] }>()

function selected(id: string): boolean {
  return props.review.draft.solutions.includes(id)
}
function toggle(id: string, checked: boolean) {
  const d = props.review.draft
  d.solutions = checked ? [...new Set([...d.solutions, id])] : d.solutions.filter((x) => x !== id)
  d.dirty = true
}
function attemptOrder(id: string): number {
  return props.review.draft.order.indexOf(id) + 1
}
function attemptIncluded(id: string): boolean {
  return props.review.draft.attempts.includes(id)
}
function attemptTitle(id: string): string {
  const a = props.review.attemptById.value.get(id)
  return props.review.draft.stepEdits[id]?.title ?? a?.detail.title ?? id
}
function linkedCount(s: CaptureSolution): number {
  return s.content.clientAttemptIds.filter((id) => props.review.draft.attempts.includes(id)).length
}
function includeRelated(s: CaptureSolution) {
  const d = props.review.draft
  for (const aid of s.content.clientAttemptIds) {
    if (!d.attempts.includes(aid)) d.attempts.push(aid)
    const a = props.review.attemptById.value.get(aid)
    for (const fid of a?.detail.evidenceRefs ?? []) {
      if (!d.artifactTouched.includes(fid) && !d.artifacts.includes(fid)) d.artifacts.push(fid)
    }
  }
  d.dirty = true
}
// 연결 시도 칩 클릭 → 해당 시도로 스크롤 + 잠깐 하이라이트
function goToStep(id: string) {
  const el = document.getElementById(`cap-step-${id}`)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const main = el.querySelector<HTMLElement>('.attempt-main')
  if (main) {
    main.classList.remove('cap-flash')
    void main.offsetWidth
    main.classList.add('cap-flash')
  }
}
function verifyTone(v: Verification): string {
  return v.result === 'PASSED' ? 'green' : v.result === 'FAILED' ? 'rose' : 'amber'
}
</script>

<template>
  <section class="section" id="solutions">
    <div class="section-head">
      <h3><span class="num">03</span>해결책 후보 <span class="muted small">{{ review.draft.solutions.length }} / {{ detail.solutions.length }}</span></h3>
    </div>

    <template v-if="detail.solutions.length">
      <div v-for="s in detail.solutions" :key="s.clientSolutionId" class="solution" :class="{ exclude: !selected(s.clientSolutionId) }">
        <div class="select-col">
          <input
            class="check"
            type="checkbox"
            :aria-label="`${s.title} 포함`"
            :checked="selected(s.clientSolutionId)"
            @change="toggle(s.clientSolutionId, ($event.target as HTMLInputElement).checked)"
          />
        </div>
        <div class="sol-main">
          <div class="sol-eyebrow">Solution Found</div>
          <div class="sol-head">
            <CapIcon name="check" class="sol-check" />
            <h3 class="sol-title grow">{{ review.solutionValue(s).title }}</h3>
            <button type="button" class="edit-link" :disabled="!selected(s.clientSolutionId)" @click="emit('edit-solution', s.clientSolutionId)">Edit</button>
          </div>
          <p v-if="review.solutionValue(s).description" class="sol-desc">{{ review.solutionValue(s).description }}</p>

          <template v-if="s.content.clientAttemptIds.length">
            <div class="sol-steps-label">포함 스텝 {{ s.content.clientAttemptIds.length }}개</div>
            <div class="sol-step-chips">
              <button
                v-for="id in s.content.clientAttemptIds"
                :key="id"
                type="button"
                class="sol-step-chip"
                :class="{ excluded: !attemptIncluded(id) }"
                @click="goToStep(id)"
              >
                <span class="nd" />
                <span class="label">시도 {{ attemptOrder(id) }} · {{ attemptTitle(id) }}</span>
                <CapIcon name="arrow" class="go" />
              </button>
            </div>
          </template>

          <div v-if="selected(s.clientSolutionId) && !linkedCount(s)" class="notice rose" style="margin-top: 12px">
            연결할 시도가 없어요. 관련 시도를 1개 이상 포함해 주세요.<br />
            <button type="button" class="btn small" @click="includeRelated(s)">관련 시도 포함</button>
          </div>

          <div v-if="review.solutionValue(s).verification" class="sol-verify">
            <div class="sol-verify-head">
              <span class="v-title">검증</span>
              <span class="v-pill" :class="verifyTone(review.solutionValue(s).verification!)">
                <CapIcon v-if="review.solutionValue(s).verification!.result === 'PASSED'" name="check" />
                {{ VERIFICATION_RESULT_LABELS[review.solutionValue(s).verification!.result] }}
              </span>
              <span v-if="review.solutionValue(s).verification!.scope" class="v-scope">범위 · {{ review.solutionValue(s).verification!.scope }}</span>
            </div>
            <div class="sol-verify-grid">
              <div v-if="review.solutionValue(s).verification!.command" class="sol-verify-field">
                <dt>실행 명령</dt><dd><code class="v-cmd">{{ review.solutionValue(s).verification!.command }}</code></dd>
              </div>
              <div v-if="review.solutionValue(s).verification!.evidence" class="sol-verify-field">
                <dt>결과·근거</dt><dd>{{ review.solutionValue(s).verification!.evidence }}</dd>
              </div>
              <div class="sol-verify-field">
                <dt>실행 여부</dt><dd>{{ review.solutionValue(s).verification!.executed ? '실제 실행함' : '실행하지 않음' }}</dd>
              </div>
              <div v-if="review.solutionValue(s).verification!.testId" class="sol-verify-field">
                <dt>테스트 ID</dt><dd>{{ review.solutionValue(s).verification!.testId }}</dd>
              </div>
              <div v-if="review.solutionValue(s).verification!.ranAt" class="sol-verify-field">
                <dt>실행 시각</dt><dd>{{ review.solutionValue(s).verification!.ranAt }}</dd>
              </div>
              <div v-if="review.solutionValue(s).verification!.commitSha" class="sol-verify-field">
                <dt>Commit</dt><dd>{{ review.solutionValue(s).verification!.commitSha }}</dd>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
    <div v-else class="notice neutral">아직 해결책 후보가 없습니다. 조사한 경과만 새 Case로 남길 수 있어요.</div>
  </section>
</template>
