import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface PrayerRequest {
  id: string;
  title: string;
  details?: string;
  status: string;
  createdAt: string;
  userId: string;
  userName: string;
}

interface PrayerTask {
  id: string;
  request: PrayerRequest;
}

interface PrayerMessage {
  id: string;
  message: string;
  requestId: string;
  requestTitle: string;
  intercessorName: string;
  createdAt: string;
}

interface PrayerState {
  requests: PrayerRequest[];
  messages: PrayerMessage[];
  currentTask: PrayerTask | null;
  prayersRemaining: number;
  requestsRemaining: number;
  skipsRemaining: number;
  hasAvailableRequests: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: PrayerState = {
  requests: [],
  messages: [],
  currentTask: null,
  prayersRemaining: 3,
  requestsRemaining: 3,
  skipsRemaining: 5,
  hasAvailableRequests: true,
  loading: false,
  error: null,
};

const prayerSlice = createSlice({
  name: 'prayer',
  initialState,
  reducers: {
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    setLimits: (state, action: PayloadAction<{
      prayersRemaining: number;
      requestsRemaining: number;
      skipsRemaining: number;
    }>) => {
      state.prayersRemaining = action.payload.prayersRemaining;
      state.requestsRemaining = action.payload.requestsRemaining;
      state.skipsRemaining = action.payload.skipsRemaining;
    },
    setRequests: (state, action: PayloadAction<PrayerRequest[]>) => {
      state.requests = action.payload;
    },
    setMessages: (state, action: PayloadAction<PrayerMessage[]>) => {
      state.messages = action.payload;
    },
    setCurrentTask: (state, action: PayloadAction<PrayerTask | null>) => {
      state.currentTask = action.payload;
    },
    setHasAvailableRequests: (state, action: PayloadAction<boolean>) => {
      state.hasAvailableRequests = action.payload;
    },
    addRequest: (state, action: PayloadAction<PrayerRequest>) => {
      state.requests.unshift(action.payload);
    },
    clearCurrentTask: (state) => {
      state.currentTask = null;
    },
  },
});

export const {
  setLoading,
  setError,
  setLimits,
  setRequests,
  setMessages,
  setCurrentTask,
  setHasAvailableRequests,
  addRequest,
  clearCurrentTask,
} = prayerSlice.actions;

export default prayerSlice.reducer;
