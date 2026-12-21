import { useRef, useState } from 'react';

export function usePendingAction() {
  const running = useRef(new Set());
  const [keys, setKeys] = useState([]);
  function track(key, action) {
    return async (...args) => {
      if (running.current.has(key)) {
        args[0]?.preventDefault?.();
        return;
      }
      running.current.add(key);
      setKeys([...running.current]);
      try {
        return await action(...args);
      } finally {
        running.current.delete(key);
        setKeys([...running.current]);
      }
    };
  }
  return { pending: key => keys.includes(key), track };
}
