import { createContext } from 'react';

/** Opens the file dialog for one input of the page. The page frame supplies it. */
export const ChooseFile = createContext(() => {});

/** Size of the data table. The page frame owns it, because the map has to make room for it. */
export const TablePanel = createContext(null);
