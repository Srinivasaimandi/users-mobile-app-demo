import { useEffect, useMemo, useState } from 'react';

import { getCountries, getOptions } from '@/api/client';
import type { Country, Option } from '@/api/types';

// Copies of public/scripts/userOptions.js on the server, used until /api/options answers
const FALLBACK_ROLES: Option[] = [
  { value: 'developer', label: 'Developer' },
  { value: 'qa-engineer', label: 'QA engineer' },
  { value: 'designer', label: 'Designer' },
  { value: 'product-manager', label: 'Product manager' },
  { value: 'support', label: 'Support' },
];

const FALLBACK_STATUSES: Option[] = [
  { value: 'active', label: 'Active' },
  { value: 'invited', label: 'Invited' },
  { value: 'suspended', label: 'Suspended' },
];

export interface ReferenceData {
  roles: Option[];
  statuses: Option[];
  countryName: (code: string) => string;
}

export const labelOf = (list: Option[], value: string) => list.find((item) => item.value === value)?.label ?? value;

/** Labels for roles, statuses and countries. Needs no sign-in; falls back to built-in copies. */
export function useReferenceData(serverUrl: string): ReferenceData {
  const [roles, setRoles] = useState(FALLBACK_ROLES);
  const [statuses, setStatuses] = useState(FALLBACK_STATUSES);
  const [countries, setCountries] = useState<Country[]>([]);

  useEffect(() => {
    let live = true;
    getOptions(serverUrl)
      .then((options) => {
        if (!live) return;
        if (options.roles?.length) setRoles(options.roles);
        if (options.statuses?.length) setStatuses(options.statuses);
      })
      .catch(() => {});
    getCountries(serverUrl)
      .then((list) => live && setCountries(list))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [serverUrl]);

  return useMemo(() => {
    const names = new Map(countries.map((country) => [country.code, country.name]));
    return { roles, statuses, countryName: (code: string) => names.get(code) ?? code };
  }, [roles, statuses, countries]);
}
