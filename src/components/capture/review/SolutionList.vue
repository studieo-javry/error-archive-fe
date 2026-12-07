<script setup lang="ts">
// 03 해결책 후보 — 포함 선택·연결 시도(클릭 스크롤)·인라인 수정(제목·설명·검증 항목추가).
import { reactive, ref } from 'vue'
import CapIcon from '@/components/capture/CapIcon.vue'
import MarkdownBody from '@/components/common/MarkdownBody.vue'
import { useCaptureToast } from '@/composables/useCaptureToast'
import type { CaptureReview } from '@/composables/useCaptureReview'
import type { CaptureDetail, CaptureSolution, Verification, VerificationResult, VerificationScope } from '@/types/capture'
import { VERIFICATION_RESULT_LABELS } from '@/utils/captureLabels'

const props = defineProps<{ review: CaptureReview; detail: CaptureDetail }>()
const { toast } = useCaptureToast()

const RESULT_OPTIONS: VerificationResult[] = ['NOT_RUN', 'PASSED', 'FAILED', 'INCONCLUSIVE']
const SCOPE_OPTIONS: VerificationScope[] = ['LOCAL', 'CI', 'MANUAL']
// 기본 필드(결과·범위·결과근거) 외 추가 가능한 검증 항목
const VITEMS = [
  { key: 'command', label: '실행 명령', mono: true },
  { key: 'testId', label: '테스트 ID', mono: false },
  { key: 'ranAt', label: '실행 시각', mono: false },
  { key: 'commitSha', label: 'Commit SHA', mono: false },
] as const
type VItemKey = (typeof VITEMS)[number]['key']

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

// ── 인라인 수정 ──
const editingId = ref<string | null>(null)
const form = reactive({
  title: '', description: '', clearVerification: false,
  result: 'NOT_RUN' as VerificationResult, scope: '' as VerificationScope | '',
  executed: false, command: '', testId: '', ranAt: '', commitSha: '', evidence: '',
  errors: [] as string[],
})
const shown = reactive<Record<VItemKey, boolean>>({ command: false, testId: false, ranAt: false, commitSha: false })

function openEdit(s: CaptureSolution) {
  const v = props.review.solutionValue(s)
  const ver = v.verification ?? { result: 'NOT_RUN' as VerificationResult, scope: null, executed: false }
  Object.assign(form, {
    title: v.title,
    description: v.description,
    clearVerification: props.review.draft.solutionEdits[s.clientSolutionId]?.clearVerification ?? false,
    result: ver.result, scope: ver.scope ?? '', executed: ver.executed,
    command: ver.command ?? '', testId: ver.testId ?? '', ranAt: ver.ranAt ?? '',
    commitSha: ver.commitSha ?? '', evidence: ver.evidence ?? '', errors: [],
  })
  shown.command = !!form.command
  shown.testId = !!form.testId
  shown.ranAt = !!form.ranAt
  shown.commitSha = !!form.commitSha
  editingId.value = s.clientSolutionId
}
function addItem(k: VItemKey) { shown[k] = true }
function removeItem(k: VItemKey) { shown[k] = false; form[k] = '' }
function save(id: string) {
  const errors: string[] = []
  if (!form.title.trim()) errors.push('해결책 제목을 입력해 주세요.')
  if (!form.clearVerification && form.result === 'PASSED') {
    if (!form.executed) errors.push('PASSED로 반영하려면 실제로 실행한 검증이어야 합니다.')
    if (![form.command, form.testId, form.evidence].some((x) => x.trim())) {
      errors.push('실행 명령, 테스트 ID 또는 결과 근거를 입력해 주세요.')
    }
  }
  if (!form.clearVerification && form.ranAt && Number.isNaN(Date.parse(form.ranAt))) {
    errors.push('실행 시각을 ISO 형식으로 입력하거나 비워 주세요.')
  }
  if (errors.length) { form.errors = errors; return }
  const nn = (s: string) => (s.trim() ? s.trim() : null)
  props.review.draft.solutionEdits[id] = {
    title: form.title.trim().slice(0, 200),
    description: form.description,
    clearVerification: form.clearVerification,
    ...(!form.clearVerification
      ? {
          verification: {
            result: form.result, scope: form.scope || null,
            command: nn(form.command), testId: nn(form.testId), executed: form.executed,
            ranAt: nn(form.ranAt), commitSha: nn(form.commitSha), evidence: nn(form.evidence),
          },
        }
      : {}),
  }
  props.review.draft.dirty = true
  editingId.value = null
  toast('해결책 수정사항을 반영 초안에 적용했어요.')
}
function resetEdit(id: string) {
  delete props.review.draft.solutionEdits[id]
  props.review.draft.dirty = true
  editingId.value = null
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
          <template v-if="editingId !== s.clientSolutionId">
            <div class="sol-eyebrow">Solution Found</div>
            <div class="sol-head">
              <CapIcon name="check" class="sol-check" />
              <h3 class="sol-title grow">{{ review.solutionValue(s).title }}</h3>
              <button type="button" class="edit-link" :disabled="!selected(s.clientSolutionId)" @click="openEdit(s)">Edit</button>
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
          </template>

          <!-- 인라인 수정 -->
          <div v-else class="editor">
            <div class="editor-top"><strong>해결책 수정</strong><button type="button" class="text-btn" @click="editingId = null">취소</button></div>
            <div class="ed-field">
              <div class="ed-label">제목</div>
              <input v-model="form.title" class="ed-input ed-title" maxlength="200" />
            </div>
            <div class="ed-field">
              <div class="ed-label">설명 <span class="opt">마크다운</span></div>
              <textarea v-model="form.description" class="vinp" style="min-height: 90px" />
            </div>

            <div class="ed-field">
              <div class="ed-label">검증 정보 <span class="opt">선택</span>
                <button type="button" class="text-btn" style="color: var(--green)" @click="form.clearVerification = !form.clearVerification">
                  {{ form.clearVerification ? '검증 포함' : '검증 제외' }}
                </button>
              </div>
              <div v-if="!form.clearVerification" class="vbox">
                <div class="vgrid2">
                  <div>
                    <div class="vsub">결과</div>
                    <select v-model="form.result" class="vinp">
                      <option v-for="r in RESULT_OPTIONS" :key="r" :value="r">{{ VERIFICATION_RESULT_LABELS[r] }}</option>
                    </select>
                  </div>
                  <div>
                    <div class="vsub">범위 <span class="opt">선택</span></div>
                    <select v-model="form.scope" class="vinp">
                      <option value="">미지정</option>
                      <option v-for="sc in SCOPE_OPTIONS" :key="sc" :value="sc">{{ sc }}</option>
                    </select>
                  </div>
                </div>
                <label class="vexec"><input v-model="form.executed" type="checkbox" class="check" />실제로 실행한 검증이에요</label>
                <p class="vhint">통과로 표시하려면 실제 실행 여부와 명령·테스트 ID·결과 근거 중 하나가 필요해요.</p>
                <div class="vfull">
                  <div class="vsub">결과·근거</div>
                  <textarea v-model="form.evidence" class="vinp" placeholder="무엇으로 통과를 확인했는지" />
                </div>

                <div v-for="it in VITEMS" :key="it.key" v-show="shown[it.key]" class="vitem">
                  <div class="vsub">{{ it.label }}<button type="button" class="rm" @click="removeItem(it.key)">항목 제거</button></div>
                  <input v-model="form[it.key]" class="vinp" :class="{ mono: it.mono }" :placeholder="it.label" />
                </div>

                <div class="vadd">
                  <span class="vadd-label">필요한 항목만 추가</span>
                  <template v-for="it in VITEMS" :key="`add-${it.key}`">
                    <button v-if="!shown[it.key]" type="button" class="vadd-chip" @click="addItem(it.key)">+ {{ it.label }}</button>
                  </template>
                </div>
              </div>
            </div>

            <div v-if="form.errors.length" class="ed-err" role="alert"><p v-for="(e, i) in form.errors" :key="i">{{ e }}</p></div>
            <div class="ed-foot">
              <button type="button" class="text-btn ghost-left" @click="resetEdit(s.clientSolutionId)">원본으로 되돌리기</button>
              <button type="button" class="btn small" @click="editingId = null">취소</button>
              <button type="button" class="btn primary small" @click="save(s.clientSolutionId)">저장</button>
            </div>
          </div>
        </div>
      </div>
    </template>
    <div v-else class="notice neutral">아직 해결책 후보가 없습니다. 조사한 경과만 새 Case로 남길 수 있어요.</div>
  </section>
</template>
