import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from '../lib/api';

const GroupsContext = createContext(null);
export function GroupsProvider({ children }) {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const loaded = useRef(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState('');
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(n => n+1), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(!loaded.current); setRefreshing(loaded.current); setError(''); setRefreshError('');
    api.get('/groups/snapshot', { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) { setGroups(data.groups || []); loaded.current = true; }
    }).catch(error => { if (!controller.signal.aborted) { if (loaded.current) setRefreshError(errorMessage(error)); else setError(errorMessage(error)); } })
      .finally(() => { if (!controller.signal.aborted) { setLoading(false); setRefreshing(false); } });
    return () => controller.abort();
  }, [revision]);
  return <GroupsContext.Provider value={{ groups, loading, error, refresh, refreshing, refreshError }}>{children}</GroupsContext.Provider>;
}
export const useGroups = () => useContext(GroupsContext);
