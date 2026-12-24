import { useEffect, useEffectEvent, useState, useRef } from 'react';

function readRoute() {
  const system = new URL(location.href).searchParams.get('sistema');
  return { system, activeMainTab: system ? 'settings' : location.hash.startsWith('#fiscal/') ? 'leitor' : history.state?.deskMain || 'hub' };
}

export function useSystemNavigation(navigate) {
  const [route, setRoute] = useState(readRoute);
  const lastSystem = useRef(route.system);
  const position = useRef(history.state?.deskIndex || 0);
  function change(
    activeMainTab,
    system = activeMainTab === 'settings' ? lastSystem.current : null,
  ) {
    if (activeMainTab === route.activeMainTab && system === route.system) return;
    if (system) lastSystem.current = system;
    if (system || route.system) {
      const url = new URL(location.href);
      if (system) url.searchParams.set('sistema', system);
      else url.searchParams.delete('sistema');
      history.replaceState(
        { ...history.state, deskMain: route.activeMainTab, deskIndex: position.current },
        '',
      );
      history.pushState({ deskMain: activeMainTab, deskIndex: ++position.current }, '', url);
    }
    setRoute({ activeMainTab, system });
  }
  const pop = useEffectEvent(() => {
    const destination = readRoute();
    const state = history.state;
    const target = state?.deskIndex || 0;
    const delta = target - position.current;
    if (!delta) return;
    let synchronous = true,
      accepted = false;
    navigate(() => {
      accepted = true;
      if (!synchronous) history.go(delta);
      position.current = target;
      if (destination.system) lastSystem.current = destination.system;
      setRoute(destination);
    });
    synchronous = false;
    if (!accepted) history.go(-delta);
  });
  useEffect(() => {
    const listener = () => pop();
    window.addEventListener('popstate', listener);
    return () => window.removeEventListener('popstate', listener);
  }, []);
  return { ...route, setActiveMainTab: change, selectSystem: (id) => change('settings', id) };
}
