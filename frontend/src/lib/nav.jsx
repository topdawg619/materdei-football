import { createContext, useContext, useState } from 'react';

const NavContext = createContext(null);

export function NavProvider({ children, initialTab = 0 }) {
  const [tab, setTab] = useState(initialTab);
  const [playerDetailId, setPlayerDetailId] = useState(null);

  return (
    <NavContext.Provider value={{ tab, setTab, playerDetailId, setPlayerDetailId }}>
      {children}
    </NavContext.Provider>
  );
}

export function useNav() {
  return useContext(NavContext);
}
