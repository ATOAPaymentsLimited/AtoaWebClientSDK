<template>
  <div class="rapyd-consent">
    <svg class="icon" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="8.5" fill="none" stroke="#4673e6" stroke-width="1.5" />
      <path d="M10 9v5" stroke="#4673e6" stroke-width="1.5" stroke-linecap="round" />
      <circle cx="10" cy="6.2" r="0.9" fill="#4673e6" />
    </svg>
    <div class="text">
      <p class="summary">
        Your card is securely stored by <strong>Rapyd</strong> for future
        payments to this merchant.
      </p>
      <button
        type="button"
        class="knowmore"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        {{ expanded ? "Show less" : "Know more" }}
        <svg class="chev" :class="{ up: expanded }" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M2 3.5 L5 6.5 L8 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
      <div class="detail" :class="{ open: expanded }" :inert="expanded ? undefined : true" :aria-hidden="!expanded">
        <div class="detail-inner">
          <p>
            By proceeding, you agree to <strong>{{ entity }}</strong>, a
            regulated payment institution, securely storing your payment
            details for future purchases from this merchant.
          </p>
          <p class="second-paragraph">
            Card data is stored in accordance with PCI DSS security standards
            and Rapyd's
            <a :href="TOS_URL" target="_blank" rel="noopener noreferrer"><strong>terms of service</strong></a>
            and
            <a :href="PRIVACY_URL" target="_blank" rel="noopener noreferrer"><strong>privacy policy</strong></a>.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";

defineProps<{ entity: string }>();

const expanded = ref(false);
const TOS_URL =
  "https://www.rapyd.net/security-compliance/checkout-terms-of-service/";
const PRIVACY_URL = "https://www.rapyd.net/security-compliance/privacy-policy/";
</script>

<style scoped>
.rapyd-consent {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  background-color: var(--info-subtle);
  border-radius: 10px;
  padding: 12px 16px;
  box-sizing: border-box;
  width: 100%;
}

@media (max-height: 600px) {
  .rapyd-consent {
    padding: 8px 12px;
  }

  p,
  .knowmore {
    font-size: 13px;
  }
}

.icon {
  flex-shrink: 0;
  margin-top: 2px;
}

.text {
  flex: 1 1 0;
  min-width: 0;
}

p {
  color: var(--info-deep);
  font-size: 14px;
  font-weight: 400;
  line-height: 150%;
  margin: 0;
  word-break: break-word;
}

p.second-paragraph {
  margin-top: 12px;
}

strong {
  font-weight: 700;
}

a {
  color: inherit;
  font-weight: 700;
  text-decoration: underline dotted;
  text-underline-offset: 2px;
}

.detail a:focus-visible {
  outline: 2px solid #29333a;
  outline-offset: 2px;
  box-shadow: 0 0 0 8px rgba(228, 38, 70, 0.16);
  border-radius: 2px;
}

.knowmore:focus-visible {
  outline: 4px solid rgba(228, 38, 70, 0.16); /* the Regal focus ring */
  outline-offset: 0;
  box-shadow: 0 0 0 1px #29333a;
  border-radius: 4px;
}

.knowmore {
  appearance: none;
  background: none;
  border: 0;
  padding: 4px 0 0;
  margin: 0;
  color: var(--info-deep);
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.chev {
  transition: transform 0.18s ease;
}

.chev.up {
  transform: rotate(180deg);
}

.detail {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.22s ease;
}

.detail.open {
  grid-template-rows: 1fr;
}

.detail-inner {
  overflow: hidden;
}

.detail p:first-child {
  margin-top: 10px;
}
</style>
