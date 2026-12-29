import { createContext, use, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { getCountries, getOptions } from '@/api/client';
import type { Country, Option } from '@/api/types';
import { ROLES, SKILLS, STATUSES } from '@/lib/user-options';
import { useSession } from '@/session';

export { labelOf } from '@/lib/user-options';

export interface ReferenceData {
  roles: Option[];
  statuses: Option[];
  skills: Option[];
  countries: Country[];
  countryName: (code: string) => string;
}

const ReferenceContext = createContext<ReferenceData | null>(null);

/** Labels for roles, statuses, skills and countries, loaded once for the signed-in screens */
export function useReferenceData(): ReferenceData {
  const value = use(ReferenceContext);
  if (!value) throw new Error('useReferenceData must be used inside <ReferenceDataProvider>');
  return value;
}

/** Needs no sign-in; until the server answers (or if it can't), uses built-in copies */
export function ReferenceDataProvider({ children }: PropsWithChildren) {
  const { settings } = useSession();
  const [roles, setRoles] = useState(ROLES);
  const [statuses, setStatuses] = useState(STATUSES);
  const [skills, setSkills] = useState(SKILLS);
  const [countries, setCountries] = useState<Country[]>([]);

  useEffect(() => {
    let live = true;
    getOptions(settings.serverUrl)
      .then((options) => {
        if (!live) return;
        if (options.roles?.length) setRoles(options.roles);
        if (options.statuses?.length) setStatuses(options.statuses);
        if (options.skills?.length) setSkills(options.skills);
      })
      .catch(() => {});
    getCountries(settings.serverUrl)
      .then((list) => live && setCountries(list))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [settings.serverUrl]);

  const value = useMemo(() => {
    const names = new Map(countries.map((country) => [country.code, country.name]));
    return { roles, statuses, skills, countries, countryName: (code: string) => names.get(code) ?? code };
  }, [roles, statuses, skills, countries]);

  return <ReferenceContext.Provider value={value}>{children}</ReferenceContext.Provider>;
}
