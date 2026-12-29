import { createContext, useContext } from 'react';
import type { PageId } from './sections';

/** Lets a page lead to another one. */
export const NavigationContext = createContext<(page: PageId) => void>(() => undefined);

export const useNavigation = () => useContext(NavigationContext);
