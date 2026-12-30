import { createNavigationContainerRef, StackActions } from '@react-navigation/native';

import type { RootParamList, Route, ScreenName } from '@/navigation/types';

// Navigation from anywhere, including outside screens (forms, sheets, helpers)
export const navigationRef = createNavigationContainerRef<RootParamList>();

function dispatch(action: Parameters<typeof navigationRef.dispatch>[0]) {
  if (navigationRef.isReady()) navigationRef.dispatch(action);
}

/** Opens a screen on top of the current one */
export function push(route: Route) {
  dispatch(StackActions.push(route.name, route.params));
}

/** Swaps the current screen for another */
export function replace(route: Route) {
  dispatch(StackActions.replace(route.name, route.params));
}

/** Back to the previous screen; when there is none (the app was opened on a link), to `fallback` */
export function goBack(fallback: Route = { name: 'Users' }) {
  if (navigationRef.isReady() && navigationRef.canGoBack()) navigationRef.goBack();
  else replace(fallback);
}

/** Back to an earlier screen, closing the ones above it; opens it if it isn't open */
export function dismissTo(name: ScreenName) {
  dispatch(StackActions.popTo(name));
}
