import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import prayerReducer from './slices/prayerSlice';
import reflectReducer from './slices/reflectSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    prayer: prayerReducer,
    reflect: reflectReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
