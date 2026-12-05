"use client";

// One shared "which model is singled out" value for the whole page.
// The charts and chips live inside the track-record page, but the fixed side
// cards are drawn by app/layout.tsx, so they cannot pass state to each other.
// A tiny store outside React lets all of them read and change the same value.

import { useSyncExternalStore } from "react";

let selectedModel: string | null = null;
const listeners = new Set<() => void>();

// The current value. React reads this through useSelectedModel below.
export function getSelectedModel(): string | null {
  return selectedModel;
}

// React calls this to find out when the value changed. The returned function
// is the unsubscribe, which React calls when a component goes away.
export function subscribeSelectedModel(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setSelectedModel(next: string | null) {
  if (next === selectedModel) return;
  selectedModel = next;
  listeners.forEach((listener) => listener());
}

// Select a model, or clear it when that model is already selected.
// An empty key means "clear", which is how the charts' Escape key asks for it.
export function toggleSelectedModel(modelKey: string) {
  setSelectedModel(modelKey === "" || modelKey === selectedModel ? null : modelKey);
}

// Hook for components: returns the selected model and re-renders the component
// whenever the selection changes.
export function useSelectedModel(): string | null {
  return useSyncExternalStore(subscribeSelectedModel, getSelectedModel, getSelectedModel);
}
