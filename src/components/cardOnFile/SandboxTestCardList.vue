<template>
  <div class="test-cards-section">
    <div class="section-heading">
      <p class="section-title" id="sandbox-cards-label">Choose a test card</p>
      <p class="section-hint">Tap a card, then add it.</p>
    </div>
    <div
      class="test-cards-list"
      :class="{ busy: disabled }"
      role="radiogroup"
      aria-labelledby="sandbox-cards-label"
    >
      <div
        v-for="card in shownCards"
        :key="card.number"
        class="test-card"
        :class="{ selected: selected === card.number }"
      >
        <button
          type="button"
          role="radio"
          class="test-card-row"
          :aria-checked="selected === card.number"
          :disabled="disabled"
          @click="$emit('select', card)"
        >
          <span class="brand-tile" aria-hidden="true">
            <img :src="brandMark(card)" alt="" width="24" height="24" />
          </span>
          <span class="test-card-main">
            <span class="test-card-number">{{ card.number }}</span>
            <span class="test-card-brand">{{ card.brand }}</span>
          </span>
          <span class="chip" :class="outcomeOf(card).kind">{{ outcomeOf(card).label }}</span>
          <span class="radio" aria-hidden="true" />
        </button>
        <p v-if="outcomeOf(card).hint" class="test-card-hint">{{ outcomeOf(card).hint }}</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import visaMark from "@/assets/images/card_visa.webp";
import mastercardMark from "@/assets/images/card_mastercard.svg";
import type { SandboxTestCard } from "@/core/services/SandboxCardService";

const props = defineProps<{
  testCards: SandboxTestCard[];
  selected: string | null;
  disabled?: boolean;
}>();

defineEmits<{ select: [card: SandboxTestCard] }>();

const SHOWN_NUMBERS = [
  "4242424242424242",
  "5555555555554444",
  "4000000000000002",
  "4000000000000119",
];

// What each card does when it is saved and when it is charged (the backend's documented test cards).
const OUTCOMES: Record<string, { kind: string; label: string; hint?: string }> = {
  "4242424242424242": { kind: "positive", label: "Charges OK" },
  "5555555555554444": { kind: "positive", label: "Charges OK" },
  "4000000000000002": { kind: "notice", label: "Charge declined" },
  "4000000000000119": {
    kind: "negative",
    label: "Fails to save",
    hint: "Simulates a failed 3DS: the dialog shows the failure screen",
  },
};
const digitsOf = (number: string) => number.replace(/\s/g, "");
const shownCards = computed(() => {
  const picked = SHOWN_NUMBERS.map((digits) =>
    props.testCards.find((card) => digitsOf(card.number) === digits),
  ).filter((card): card is SandboxTestCard => Boolean(card));
  return picked.length ? picked : props.testCards.slice(0, 3);
});

defineExpose({ firstCard: () => shownCards.value[0] });

const brandMark = (card: SandboxTestCard) =>
  /master/i.test(card.brand) ? mastercardMark : visaMark;

const outcomeOf = (card: SandboxTestCard): { kind: string; label: string; hint?: string } =>
  OUTCOMES[digitsOf(card.number)] ??
  (/successfully/i.test(card.description)
    ? { kind: "positive", label: "Saves" }
    : { kind: "notice", label: "See the docs" });
</script>

<style scoped>
/* Values come from the dashboard's BusinessSelectTile, RegalRadio and RegalChip. */
.test-cards-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.section-title {
  margin: 0;
  color: #29333a;
  font-size: 13px;
  font-weight: 600;
  line-height: 150%;
}

.section-hint {
  margin: 0;
  color: #475664;
  font-size: 13px;
  line-height: 150%;
}

.test-cards-list {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.test-card {
  border-radius: 10px;
  background: #f6f8f9;
}

.test-card.selected {
  background: #fff6f8;
}

.test-card-hint {
  margin: 0;
  padding: 0 12px 8px 64px; /* the 12px row padding, the 40px brand tile, its 4px margin and the 8px gap */
  color: #475664;
  font-size: 12px;
  line-height: 150%;
}

.test-cards-list.busy {
  opacity: 0.6;
}

.test-card-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 12px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  box-sizing: border-box;
}

.test-card-row:disabled {
  cursor: default;
}

.test-card-row:focus-visible {
  outline: 4px solid rgba(228, 38, 70, 0.16); /* the Regal focus ring */
  outline-offset: 0;
  box-shadow: 0 0 0 1px #29333a;
}

.brand-tile {
  margin-right: 4px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 40px;
  height: 40px;
  border: 1px solid #f2f5f6;
  border-radius: 8px;
  background: #fff;
  overflow: hidden;
}

.brand-tile img {
  display: block;
  width: 24px;
  height: 24px;
  object-fit: contain;
}

.test-card-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.test-card-number {
  color: #0d1011;
  font-size: 13px;
  font-weight: 600;
  line-height: 150%;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.test-card-brand {
  text-transform: capitalize;
  color: #6a8090;
  font-size: 12px;
  line-height: 150%;
}

.chip {
  flex: none;
  padding: 4px 6px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  line-height: 150%;
  white-space: nowrap;
}

.chip.positive {
  color: #2a7e62;
  background: #eafaf4;
}

.chip.negative {
  color: #cc100f;
  background: #fff4f4;
}

.chip.notice {
  color: #71500f;
  background: #fff8e9;
}

/* Narrow screens: the outcome chip moves under the card number, which is never cut. */
/* Short screens: no helper line, and closer blocks. */
@media (max-height: 600px) {
  .section-hint {
    display: none;
  }

  .test-cards-section {
    gap: 8px;
  }
}

/* Phones: no brand tile and a hint only for the selected card, so the list and the button above
   the fold stay as short as possible. */
@media (max-width: 480px) {
  .test-card:not(.selected) .test-card-hint {
    display: none;
  }
}

/* A narrow list (a phone, or a desktop pane below 1100px): no brand tile, the hint lines up with the text. */
@container (max-width: 339px) {
  .brand-tile {
    display: none;
  }

  .test-card-hint {
    padding-left: 12px;
  }
}

/* Phones with a short screen: tighter rows, so the button stays above the fold. */
@media (max-width: 1023px) and (max-height: 760px) {
  .section-hint {
    display: none;
  }

  .test-card-row {
    padding-block: 6px;
  }

  .test-cards-list {
    gap: 4px;
  }
}

/* Very narrow phones: the text shrinks a little instead of wrapping the chip. */
@container (max-width: 289px) {
  .test-card-number {
    font-size: 12px;
  }

  .chip {
    padding: 4px;
    font-size: 11px;
  }
}

.radio {
  flex: none;
  box-sizing: border-box;
  width: 20px;
  height: 20px;
  border: 1.5px solid #ced7dd;
  border-radius: 100px;
  background: transparent;
}

.selected .radio {
  border: 2px solid #0d1011;
  background: radial-gradient(circle closest-side, #0d1011 5px, transparent 5.5px);
}
</style>
