import { router, type Href } from 'expo-router';

/** Back to the previous screen; when there is none (the app was opened on a deep link), to `fallback` */
export function goBack(fallback: Href = '/') {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
