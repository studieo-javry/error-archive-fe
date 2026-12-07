import { ref } from 'vue'

export interface ToastAction {
  label: string
  run: () => void
}

// 캡처 화면용 경량 토스트(문자열 + 선택적 실행취소 액션). 서버 알림(notificationStore)과 별개의 임시 안내.
const message = ref<string | null>(null)
const action = ref<ToastAction | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined

export function useCaptureToast() {
  // act 가 있으면(실행취소 가능) 조금 더 오래 띄운다.
  function toast(text: string, act?: ToastAction) {
    message.value = text
    action.value = act ?? null
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      message.value = null
      action.value = null
    }, act ? 5200 : 3600)
  }

  function runAction() {
    const a = action.value
    message.value = null
    action.value = null
    if (timer) clearTimeout(timer)
    a?.run()
  }

  return { message, action, toast, runAction }
}
