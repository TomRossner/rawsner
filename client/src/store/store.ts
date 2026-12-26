import { configureStore } from '@reduxjs/toolkit';
import filesReducer, { storeFiles } from './slices/filesSlice';

export const store = configureStore({
  reducer: {
    files: filesReducer,
  },
});

// Remember recent photos, batching bursts of changes into one write
let stored = store.getState().files.files;
let timer: ReturnType<typeof setTimeout> | undefined;
store.subscribe(() => {
  const { files } = store.getState().files;
  if (files === stored) return;
  stored = files;
  clearTimeout(timer);
  timer = setTimeout(() => storeFiles(files), 300);
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
