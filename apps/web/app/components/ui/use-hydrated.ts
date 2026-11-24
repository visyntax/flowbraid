import { useSyncExternalStore } from "react";

const subscribeToNothing = () => () => {};
const onceHydrated = () => true;
const untilHydrated = () => false;

/**
 * False while the page hydrates its prerendered HTML, true from the render that follows and in
 * every render after navigating inside the app. The prerendered page cannot know the address's part
 * from "#", and hydration keeps markup that differs from the HTML as built, so what depends on it
 * waits for this.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribeToNothing, onceHydrated, untilHydrated);
}
