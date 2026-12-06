import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, errorMessage } from '../lib/api';

const GroupsContext = createContext(null);
export function GroupsProvider({ children }) {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(n => n+1), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    api.get('/groups/snapshot', { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setGroups(data.groups || []);
    }).catch(error => { if (!controller.signal.aborted) setError(errorMessage(error)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);
  return <GroupsContext.Provider value={{ groups, loading, error, refresh }}>{children}</GroupsContext.Provider>;
}
export const useGroups = () => useContext(GroupsContext);
