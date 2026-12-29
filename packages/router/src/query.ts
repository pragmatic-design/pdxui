// Address helpers for consumers that do not own an outlet. Both entries share the
// live router's state and navigation hook. Importing this module installs no listeners.
export { currentQuery, currentSearch } from './state';
export { setQuery, setQueryParam } from './address';
