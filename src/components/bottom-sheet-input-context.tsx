import { createContext, useContext, type ReactNode } from 'react';

const BottomSheetInputContext = createContext(false);

export function BottomSheetInputProvider({ children }: { children: ReactNode }) {
  return <BottomSheetInputContext.Provider value={true}>{children}</BottomSheetInputContext.Provider>;
}

export function useBottomSheetInput() {
  return useContext(BottomSheetInputContext);
}
