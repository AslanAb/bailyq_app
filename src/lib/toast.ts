import Toast from 'react-native-toast-message';

import { getUserFacingErrorMessage } from '@/src/lib/user-facing-errors';

type ToastOptions = {
  text1: string;
  text2?: string;
};

export function showSuccessToast({ text1, text2 }: ToastOptions) {
  Toast.show({
    type: 'success',
    text1,
    text2,
    position: 'top',
    visibilityTime: 2500,
  });
}

export function showErrorToast({ text1, text2 }: ToastOptions) {
  Toast.show({
    type: 'error',
    text1,
    text2: getUserFacingErrorMessage(text2),
    position: 'top',
    visibilityTime: 3000,
  });
}

export function showInfoToast({ text1, text2 }: ToastOptions) {
  Toast.show({
    type: 'info',
    text1,
    text2,
    position: 'top',
    visibilityTime: 2500,
  });
}
