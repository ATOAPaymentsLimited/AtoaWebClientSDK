<template>
  <div class="save-card-sandbox">
    <SaveCardLoader v-if="sessionLoading" class="loader-block" />
    <template v-if="session">
      <SandboxCardForm
        :test-cards="session.testCards"
        :submitting="submitting"
        :error-message="formError"
        @submit="handleSubmit"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import SaveCardLoader from "@/components/cardOnFile/SaveCardLoader.vue";
import SandboxCardForm from "@/components/cardOnFile/SandboxCardForm.vue";
import type { SandboxCardFormPayload } from "@/components/cardOnFile/SandboxCardForm.vue";
import { SandboxCardService } from "@/core/services/SandboxCardService";
import type { SandboxAddCardSession } from "@/core/services/SandboxCardService";
import {
  SAVE_CARD_COPY,
  type SaveCardOutcome,
} from "@/core/utils/saveCardMessages";
import {
  outcomeFromMissingPaymentMethod,
  outcomeFromSandboxLoadError,
  outcomeFromSandboxSession,
  resultFromSandboxSaveError,
} from "@/core/utils/saveCardOutcome";

const props = defineProps<{ cardToken: string }>();

const emit = defineEmits<{
  (e: "saved", paymentMethodId: string): void;
  (e: "outcome", outcome: SaveCardOutcome): void;
  (e: "loaded", businessName?: string): void;
  (e: "busy", active: boolean): void;
}>();

const service = new SandboxCardService();
const abort = new AbortController();
const session = ref<SandboxAddCardSession | null>(null);
const sessionLoading = ref(false);
const submitting = ref(false);
const formError = ref<string | null>(null);

async function loadSession() {
  sessionLoading.value = true;
  try {
    const result = await service.getAddCardSession(props.cardToken, abort.signal);
    if (abort.signal.aborted) return;
    const blocked = outcomeFromSandboxSession(result);
    if (blocked) {
      emit("loaded");
      emit("outcome", blocked);
      return;
    }
    session.value = result;
    emit("loaded", result.businessName);
  } catch (error) {
    if (abort.signal.aborted) return;
    emit("loaded");
    emit("outcome", outcomeFromSandboxLoadError(error));
  } finally {
    sessionLoading.value = false;
  }
}

async function handleSubmit(payload: SandboxCardFormPayload) {
  if (submitting.value) return;
  formError.value = null;
  submitting.value = true;

  try {
    const result = await service.saveCard(
      { cardToken: props.cardToken, ...payload },
      abort.signal,
    );
    if (abort.signal.aborted) return;
    if (result.status === "success") {
      if (result.paymentMethodId) emit("saved", result.paymentMethodId);
      else emit("outcome", outcomeFromMissingPaymentMethod());
      return;
    }
    emit("outcome", {
      view: "failed",
      message: SAVE_CARD_COPY.verificationNotCompletedClose,
      retryable: false,
      code: "CARD_3DS_FAILED",
      raw: "SANDBOX_PAGE_3DS_FAIL",
    });
  } catch (error) {
    if (abort.signal.aborted) return;
    const result = resultFromSandboxSaveError(error);
    if ("outcome" in result) emit("outcome", result.outcome);
    else formError.value = result.inlineError;
  } finally {
    submitting.value = false;
  }
}

watch(submitting, (value) => emit("busy", value));

onMounted(loadSession);
onBeforeUnmount(() => abort.abort());
</script>

<style scoped>
.save-card-sandbox {
  width: 100%;
  box-sizing: border-box;
}
</style>
