<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { evaluate } from '@/api/session'

const props = defineProps<{
  sessionId: string
}>()

const emit = defineEmits<{
  close: []
  submitted: [score: number]
}>()

const dialogRef = ref<HTMLDialogElement | null>(null)
const score = ref(5)
const comment = ref('')
const submitting = ref(false)
const errorMessage = ref('')
const selectedTags = ref<string[]>([])
const tags = ['解决问题', '响应快', '态度好', '未解决', '回复慢']

onMounted(() => {
  dialogRef.value?.showModal()
})

function toggleTag(tag: string) {
  if (selectedTags.value.includes(tag)) {
    selectedTags.value = selectedTags.value.filter((item) => item !== tag)
  } else {
    selectedTags.value.push(tag)
  }
}

async function submit() {
  submitting.value = true
  errorMessage.value = ''
  try {
    const res = await evaluate({
      sessionId: props.sessionId,
      score: score.value,
      tags: selectedTags.value,
      comment: comment.value
    })
    if (res.code !== 0) throw new Error(res.msg)
    emit('submitted', score.value)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : String(error)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <dialog
    ref="dialogRef"
    class="evaluate-dialog"
    aria-labelledby="evaluate-title"
    @cancel.prevent="emit('close')"
  >
    <form class="dialog-body" @submit.prevent="submit">
      <button type="button" class="close-btn" aria-label="关闭评价" autofocus @click="emit('close')">
        ×
      </button>
      <h2 id="evaluate-title">服务评价</h2>
      <p class="dialog-description">本次服务是否解决了您的问题？</p>

      <fieldset class="rating-field">
        <legend>服务评分</legend>
        <div class="stars">
          <span v-for="n in 5" :key="n" class="star-item">
            <input
              :id="`score-${n}`"
              v-model="score"
              class="score-input"
              type="radio"
              name="score"
              :value="n"
            >
            <label :for="`score-${n}`" class="star" :class="{ active: n <= score }" :aria-label="`${n} 星`">
              ★
            </label>
          </span>
        </div>
      </fieldset>

      <div class="tags" aria-label="服务评价标签">
        <button
          v-for="tag in tags"
          :key="tag"
          type="button"
          class="tag"
          :class="{ active: selectedTags.includes(tag) }"
          :aria-pressed="selectedTags.includes(tag)"
          @click="toggleTag(tag)"
        >
          {{ tag }}
        </button>
      </div>

      <label class="comment-label" for="evaluate-comment">补充建议（选填）</label>
      <textarea id="evaluate-comment" v-model="comment" placeholder="请输入您的建议..." rows="3" />
      <p v-if="errorMessage" class="error-message" role="alert">{{ errorMessage }}</p>

      <button class="submit-btn" :disabled="submitting" type="submit">
        {{ submitting ? '提交中…' : '提交评价' }}
      </button>
    </form>
  </dialog>
</template>

<style scoped>
.evaluate-dialog {
  width: min(100%, 480px);
  max-width: 100vw;
  max-height: 85vh;
  max-height: 85dvh;
  margin: auto auto 0;
  padding: 0;
  border: none;
  border-radius: 20px 20px 0 0;
  color: #333;
  background: #fff;
}
.evaluate-dialog[open] {
  display: block;
}
.evaluate-dialog:modal,
.evaluate-dialog::backdrop {
  overscroll-behavior: contain;
}
.evaluate-dialog::backdrop {
  background: rgb(0 0 0 / 45%);
}
.dialog-body {
  position: relative;
  padding: 24px 20px calc(20px + var(--uikit-safe-bottom, 0px));
  text-align: center;
}
.close-btn {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 36px;
  height: 36px;
  padding: 0;
  border: none;
  color: #666;
  background: transparent;
  font-size: 26px;
  line-height: 1;
  cursor: pointer;
}
h2 {
  margin: 0;
  font-size: 20px;
}
.dialog-description {
  margin: 8px 0 16px;
  color: #777;
  font-size: 14px;
}
.rating-field {
  margin: 0;
  padding: 0;
  border: none;
}
.rating-field legend {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.stars {
  display: flex;
  justify-content: center;
  margin-bottom: 18px;
}
.star-item {
  position: relative;
}
.score-input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
}
.star {
  display: block;
  padding: 2px 6px;
  color: #ddd;
  font-size: 34px;
  line-height: 1.2;
  cursor: pointer;
}
.star.active {
  color: #ff9800;
}
.score-input:focus-visible + .star {
  outline: 2px solid #3b6cff;
  outline-offset: 1px;
  border-radius: 4px;
}
.tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-bottom: 18px;
}
.tag {
  padding: 6px 12px;
  border: 1px solid #dcdcdc;
  border-radius: 16px;
  color: #555;
  background: #fff;
  font-size: 13px;
  cursor: pointer;
}
.tag.active {
  border-color: #3b6cff;
  color: #3b6cff;
  background: #eef2ff;
}
.comment-label {
  display: block;
  margin-bottom: 8px;
  color: #666;
  font-size: 13px;
  text-align: left;
}
textarea {
  box-sizing: border-box;
  width: 100%;
  margin-bottom: 16px;
  padding: 10px;
  border: 1px solid #dcdcdc;
  border-radius: 8px;
  font: inherit;
  resize: none;
}
.error-message {
  margin: 0 0 12px;
  color: #d93025;
  font-size: 13px;
}
.submit-btn {
  width: 100%;
  padding: 12px;
  border: none;
  border-radius: 22px;
  color: #fff;
  background: #3b6cff;
  font-size: 15px;
  cursor: pointer;
}
.submit-btn:disabled {
  opacity: 0.7;
}
@media (min-width: 600px) {
  .evaluate-dialog {
    width: 420px;
    margin: auto;
    border-radius: 20px;
  }
}
</style>
