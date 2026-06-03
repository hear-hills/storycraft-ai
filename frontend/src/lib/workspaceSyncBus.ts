export interface ProjectSyncEvent {
  projectId: string;
  source: string;
  timestamp: number;
  changes?: {
    worldSettings?: number;
    characters?: number;
    plotOutline?: number;
  };
}

const SYNC_EVENT_NAME = 'storycraft:project-sync';
const STORAGE_KEY_PREFIX = 'storycraft:project-sync:';

const storageKey = (projectId: string) => `${STORAGE_KEY_PREFIX}${projectId}`;

export const emitProjectSync = (event: ProjectSyncEvent) => {
  if (typeof window === 'undefined') return;

  window.dispatchEvent(new CustomEvent<ProjectSyncEvent>(SYNC_EVENT_NAME, { detail: event }));
  window.localStorage.setItem(storageKey(event.projectId), JSON.stringify(event));
};

export const subscribeProjectSync = (
  projectId: string,
  onEvent: (event: ProjectSyncEvent) => void
): (() => void) => {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const onCustomEvent = (raw: Event) => {
    const event = raw as CustomEvent<ProjectSyncEvent>;
    if (!event.detail || event.detail.projectId !== projectId) return;
    onEvent(event.detail);
  };

  const onStorageEvent = (event: StorageEvent) => {
    if (event.key !== storageKey(projectId) || !event.newValue) return;
    try {
      const parsed = JSON.parse(event.newValue) as ProjectSyncEvent;
      if (parsed.projectId === projectId) {
        onEvent(parsed);
      }
    } catch {
      // Ignore malformed payload
    }
  };

  window.addEventListener(SYNC_EVENT_NAME, onCustomEvent as EventListener);
  window.addEventListener('storage', onStorageEvent);

  return () => {
    window.removeEventListener(SYNC_EVENT_NAME, onCustomEvent as EventListener);
    window.removeEventListener('storage', onStorageEvent);
  };
};
