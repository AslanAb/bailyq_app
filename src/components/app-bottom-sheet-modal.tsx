import {
  BottomSheetModal,
  type BottomSheetModalProps,
} from '@gorhom/bottom-sheet';
import { forwardRef, type ComponentRef, type ReactNode } from 'react';

import { BottomSheetInputProvider } from '@/src/components/bottom-sheet-input-context';

export type AppBottomSheetModalRef = ComponentRef<typeof BottomSheetModal>;

export const AppBottomSheetModal = forwardRef<AppBottomSheetModalRef, BottomSheetModalProps>(
function AppBottomSheetModal({ children, ...props }, ref) {
  return (
    <BottomSheetModal
      ref={ref}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      {...props}
    >
      <BottomSheetInputProvider>{children as ReactNode}</BottomSheetInputProvider>
    </BottomSheetModal>
  );
});
