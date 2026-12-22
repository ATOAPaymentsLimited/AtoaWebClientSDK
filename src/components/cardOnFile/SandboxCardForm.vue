<template>
  <div class="sandbox-card-form">
    <div class="notice" role="note">
      <svg class="notice-icon" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="10" fill="#e6ae40" />
        <path d="M10 9v5" stroke="#fff" stroke-width="1.75" stroke-linecap="round" />
        <circle cx="10" cy="5.9" r="1" fill="#fff" />
      </svg>
      <p>Test mode. No real card is charged.</p>
    </div>

    <SandboxTestCardList
      v-if="testCards?.length"
      ref="cardList"
      :test-cards="testCards"
      :selected="selectedNumber"
      :disabled="submitting"
      @select="fillCard"
    />

    <form class="card-form" novalidate autocomplete="off" @submit.prevent="handleSubmit">
      <button
        ref="disclosure"
        type="button"
        class="text-link"
        :aria-expanded="showFields"
        aria-controls="sandbox-manual-fields"
        @click="toggleFields"
      >
        {{ showFields ? "Hide card details" : "Use another test card" }}
        <svg class="chev" :class="{ up: showFields }" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M2 3.5 L5 6.5 L8 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
      <div v-show="showFields" id="sandbox-manual-fields" class="manual-fields">
        <p class="helper">More test cards are in the Atoa docs.</p>
        <div class="form-field">
          <label for="sandbox-cardholder-name">Cardholder name</label>
          <input id="sandbox-cardholder-name" v-model="cardholderName" type="text" autocomplete="off" placeholder="Name on card" @input="clearValidationError" />
        </div>
        <div class="form-field">
          <label for="sandbox-card-number">Card number</label>
          <input id="sandbox-card-number" v-model="cardNumber" type="text" inputmode="numeric" autocomplete="off" placeholder="4242 4242 4242 4242" maxlength="23" @input="onCardNumberInput" />
        </div>
        <div class="form-row">
          <div class="form-field expiry-field">
            <label for="sandbox-expiry-month">Expiry (MM / YY)</label>
            <div class="expiry-inputs">
              <input id="sandbox-expiry-month" v-model="expiryMonth" type="text" inputmode="numeric" autocomplete="off" placeholder="MM" maxlength="2" @input="onExpiryMonthInput" />
              <span class="expiry-separator">/</span>
              <input id="sandbox-expiry-year" v-model="expiryYear" type="text" inputmode="numeric" autocomplete="off" placeholder="YY" maxlength="2" @input="onExpiryYearInput" />
            </div>
          </div>
          <div class="form-field cvc-field">
            <label for="sandbox-cvc">CVC</label>
            <input id="sandbox-cvc" v-model="cvc" type="text" inputmode="numeric" autocomplete="off" placeholder="123" maxlength="4" @input="onCvcInput" />
          </div>
        </div>
      </div>
      <p v-for="message in displayErrors" :key="message" class="form-error" role="alert">{{ message }}</p>
      <SaveCardButton ref="addButton" type="submit" :loading="submitting">
        {{ submitting ? "Adding card…" : SAVE_CARD_COPY.addCard }}
      </SaveCardButton>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue";
import SaveCardButton from "@/components/cardOnFile/SaveCardButton.vue";
import SandboxTestCardList from "@/components/cardOnFile/SandboxTestCardList.vue";
import type { SandboxTestCard } from "@/core/services/SandboxCardService";
import { SAVE_CARD_COPY } from "@/core/utils/saveCardMessages";
import {
  cardholderNameForSubmit,
  cardNumberFromInput,
  sanitizeDigits,
} from "@/core/utils/sandboxCardInput";

export interface SandboxCardFormPayload {
  cardNumber: string;
  expiryMonth: number;
  expiryYear: number;
  cvc: string;
  name: string;
}

const props = withDefaults(
  defineProps<{
    testCards?: SandboxTestCard[];
    submitting?: boolean;
    errorMessage?: string | null;
  }>(),
  { submitting: false, errorMessage: null },
);

const emit = defineEmits<{ submit: [payload: SandboxCardFormPayload] }>();

const cardholderName = ref("");
const cardNumber = ref("");
const expiryMonth = ref("");
const expiryYear = ref("");
const cvc = ref("");
const validationErrors = ref<string[]>([]);
const selectedNumber = ref<string | null>(null);
const showFields = ref(false);
const addButton = ref<{ $el: HTMLElement } | null>(null);
const disclosure = ref<HTMLElement | null>(null);

const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

// Opening the manual fields brings them to the top of the pane, so they are visible at once.
const toggleFields = async () => {
  showFields.value = !showFields.value;
  if (!showFields.value) return;
  await nextTick();
  disclosure.value?.scrollIntoView({ block: "start", behavior: scrollBehavior() });
};

// Saving shows its progress: the busy button is brought into view.
watch(
  () => props.submitting,
  (busy) => {
    if (busy) addButton.value?.$el.scrollIntoView({ block: "nearest", behavior: scrollBehavior() });
  },
);
const cardList = ref<{ firstCard: () => SandboxTestCard | undefined } | null>(null);

const displayErrors = computed(() =>
  validationErrors.value.length
    ? validationErrors.value
    : props.errorMessage
      ? [props.errorMessage]
      : [],
);

// A validation message pushes the button down: it is brought back into view, so it never ends up cut.
watch(displayErrors, async (messages) => {
  if (!messages.length) return;
  await nextTick();
  addButton.value?.$el.scrollIntoView({ block: "nearest", behavior: scrollBehavior() });
});

const clearValidationError = () => {
  validationErrors.value = [];
};

const onCardNumberInput = () => {
  clearValidationError();
  cardNumber.value = cardNumberFromInput(cardNumber.value);
};
const onExpiryMonthInput = () => {
  clearValidationError();
  expiryMonth.value = sanitizeDigits(expiryMonth.value, 2);
};
const onExpiryYearInput = () => {
  clearValidationError();
  expiryYear.value = sanitizeDigits(expiryYear.value, 2);
};
const onCvcInput = () => {
  clearValidationError();
  cvc.value = sanitizeDigits(cvc.value, 4);
};

const fillCard = (card: SandboxTestCard) => {
  clearValidationError();
  selectedNumber.value = card.number;
  cardNumber.value = cardNumberFromInput(card.number);
  if (!expiryMonth.value) expiryMonth.value = "12";
  if (!expiryYear.value) expiryYear.value = "34";
  if (!cvc.value) cvc.value = "123";
  if (!cardholderName.value) cardholderName.value = "Sandbox Tester";
};

// The first listed card is selected, so Add card works straight away.
onMounted(() => {
  const first = cardList.value?.firstCard();
  if (first) fillCard(first);
});

// Only the documented test cards are ever posted, so a real card that the browser autofilled
// never leaves the page.
// When the session sends no list there is nothing to restrict to, and the backend still checks.
const isDocumentedTestCard = (digits: string) =>
  !props.testCards?.length ||
  props.testCards.some((card) => card.number.replace(/\s/g, "") === digits);

const isPastExpiry = (month: number, year: number) => {
  const now = new Date();
  const fullYear = 2000 + year;
  return (
    fullYear < now.getFullYear() ||
    (fullYear === now.getFullYear() && month < now.getMonth() + 1)
  );
};

const handleSubmit = () => {
  if (props.submitting) return;

  const numberDigits = cardNumber.value.replace(/\s/g, "");
  const month = Number(expiryMonth.value);

  const errors: string[] = [];
  if (!cardholderName.value.trim()) errors.push("Please enter the cardholder name.");
  if (!isDocumentedTestCard(numberDigits)) errors.push("Please enter a valid card number.");
  if (!expiryMonth.value || month < 1 || month > 12) {
    errors.push("Please enter a valid expiry month (MM).");
  } else if (!/^\d{2}$/.test(expiryYear.value)) {
    errors.push("Please enter a valid expiry year (YY).");
  } else if (isPastExpiry(month, Number(expiryYear.value))) {
    errors.push("Please enter a valid expiry date (MM/YY).");
  }
  if (!/^\d{3,4}$/.test(cvc.value)) errors.push("Please enter a valid CVC.");
  if (errors.length) {
    validationErrors.value = errors;
    return;
  }

  emit("submit", {
    cardNumber: numberDigits,
    expiryMonth: month,
    expiryYear: Number(expiryYear.value),
    cvc: cvc.value,
    name: cardholderNameForSubmit(cardholderName.value),
  });
};
</script>

<style scoped src="./SandboxCardForm.css"></style>
