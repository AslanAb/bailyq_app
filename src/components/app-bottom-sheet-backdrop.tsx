import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useCallback } from 'react';

/** -0.5 avoids a gorhom bug where animatedIndex stops at ~-0.999 and leaves a touch-blocking backdrop. */
const BACKDROP_DISAPPEARS_ON_INDEX = -0.5;

export function AppBottomSheetBackdrop(props: BottomSheetBackdropProps) {
  return (
    <BottomSheetBackdrop
      {...props}
      disappearsOnIndex={BACKDROP_DISAPPEARS_ON_INDEX}
      appearsOnIndex={0}
      pressBehavior="close"
    />
  );
}

export function useAppBottomSheetBackdrop() {
  return useCallback(
    (props: BottomSheetBackdropProps) => <AppBottomSheetBackdrop {...props} />,
    []
  );
}
