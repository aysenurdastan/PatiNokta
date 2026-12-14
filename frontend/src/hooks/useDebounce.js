import { useEffect, useState } from 'react';

/**
 * Arama ve filtre girdilerinde gereksiz API çağrılarını önlemek için değer geciktirici.
 * Varsayılan gecikme süresi performans kuralları gereği en az 300ms'dir.
 */
export function useDebounce(value, delay = 300) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}
