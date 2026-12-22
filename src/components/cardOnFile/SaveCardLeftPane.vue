<template>
  <div class="content-left">
    <div class="content-left-bottom">
      <div class="merchant-card">
        <div class="merchant-logo">
          <img :src="placeholder" alt="" />
        </div>
        <SaveCardSkeleton v-if="loading" width="140px" />
        <p v-else class="merchant-name" :title="name">{{ name }}</p>
        <p class="merchant-caption">Add a card for future payments</p>
      </div>
      <div class="spacer"></div>
      <LeftPaneFooter :show-trust-badges="false" help-lead="Need help?" />
    </div>
  </div>
</template>

<script setup lang="ts">
import LeftPaneFooter from "@/components/leftPane/LeftPaneFooter.vue";
import SaveCardSkeleton from "@/components/cardOnFile/SaveCardSkeleton.vue";
import placeholder from "@/assets/images/store_image_placeholder.svg";

defineProps<{ name: string; loading: boolean; themed?: boolean }>();
</script>

<style scoped>
.content-left {
  flex: 1;
  display: flex;
  flex-direction: column;
  background-color: var(--save-card-accent, var(--primary-900));
  background-image: url("@/assets/images/left_pane_background.svg");
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  border-top-left-radius: 16px;
  border-bottom-left-radius: 16px;
  max-width: 50%;
}

.content-left-bottom {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 20px;
  overflow: hidden;
}

.spacer {
  flex: 1;
  min-height: 20px;
}

.merchant-card {
  background: var(--base-white);
  border-radius: 16px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.merchant-logo {
  width: 40px;
  height: 40px;
  border: 1px solid var(--grey-100);
  border-radius: 8px;
  overflow: hidden;
}

.merchant-logo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.merchant-caption {
  margin: -4px 0 0;
  font-size: 13px;
  line-height: 150%;
  color: #475664;
}

/* One footer rhythm: 12px from the chip to the legal text, 4px between its lines. */
.content-left :deep(.footer-help-section) {
  margin-top: 12px;
}

/* The footer links sit on the dark pane, so their focus ring is white. The padding and the matching
   negative margin are always there, so nothing moves when a link takes focus; the wider word
   spacing leaves 2px between the ring and the neighbouring words. */
.content-left :deep(a) {
  padding-inline: 1px;
  margin-inline: -1px;
  border-radius: 3px;
}

.content-left :deep(.footer-help-text) {
  word-spacing: 2px;
}

.content-left :deep(a:focus-visible) {
  outline: 2px solid #fff;
  outline-offset: 0;
}

.content-left :deep(.footer-help-text:first-child) {
  margin-top: 0;
}

.merchant-name {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: var(--base-black);
  word-break: break-word;
}
</style>
