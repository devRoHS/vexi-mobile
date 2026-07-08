import { createContext, useContext, useState, type ReactNode } from 'react';

interface NestedTabSwipeContextValue {
  childSwiping: boolean;
  setChildSwiping: (value: boolean) => void;
}

const NestedTabSwipeContext = createContext<NestedTabSwipeContextValue | null>(null);

export function NestedTabSwipeProvider({ children }: { children: ReactNode }) {
  const [childSwiping, setChildSwiping] = useState(false);

  return (
    <NestedTabSwipeContext.Provider value={{ childSwiping, setChildSwiping }}>
      {children}
    </NestedTabSwipeContext.Provider>
  );
}

function useNestedTabSwipeContext(): NestedTabSwipeContextValue {
  const value = useContext(NestedTabSwipeContext);
  if (!value) {
    throw new Error('NestedTabSwipeProvider is required');
  }
  return value;
}

export function useNestedTabSwipeState(): boolean {
  return useNestedTabSwipeContext().childSwiping;
}

export function useSubTabNavigatorSwipeHandlers(): {
  onSwipeStart: () => void;
  onSwipeEnd: () => void;
} {
  const { setChildSwiping } = useNestedTabSwipeContext();
  return {
    onSwipeStart: () => setChildSwiping(true),
    onSwipeEnd: () => setChildSwiping(false),
  };
}

export function useResetNestedTabSwipeOnBlur(): () => void {
  const { setChildSwiping } = useNestedTabSwipeContext();
  return () => setChildSwiping(false);
}
