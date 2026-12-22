<template>
  <button type="button" class="close-button" aria-label="Close">
    <!-- The size is pinned twice (attributes and scoped CSS) so no outside rule can change it. -->
    <svg class="close-icon" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M8.5 8.5l7 7M15.5 8.5l-7 7"
        fill="none"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linecap="round"
      />
    </svg>
  </button>
</template>

<style scoped>
/* The dashboard's RegalCloseButton: 32px hit area, 24px icon, darker on hover and focus. */
.close-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 100px;
  background: #f2f5f6; /* the painted 32px circle */
  color: #6a8090;
  cursor: pointer;
}

.close-button:hover,
.close-button:focus-visible {
  color: #475664;
}

.close-button:focus-visible {
  outline: 4px solid rgba(228, 38, 70, 0.16); /* the Regal focus ring */
  outline-offset: 0;
  box-shadow: 0 0 0 1px #29333a;
}

.close-icon {
  display: block;
  flex: none;
  width: 24px;
  height: 24px;
  max-width: none;
}
</style>
