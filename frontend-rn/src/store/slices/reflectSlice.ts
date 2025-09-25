import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface Reflection {
  id: string;
  text: string;
  createdAt: string;
  response?: {
    scriptureRef: string;
    scriptureText: string;
    responseText: string;
  };
}

interface ReflectState {
  reflections: Reflection[];
  currentReflection: Reflection | null;
  currentResponse: any;
  showReflectionResult: boolean;
  currentPage: number;
  hasMoreReflections: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: ReflectState = {
  reflections: [],
  currentReflection: null,
  currentResponse: null,
  showReflectionResult: false,
  currentPage: 1,
  hasMoreReflections: true,
  loading: false,
  error: null,
};

const reflectSlice = createSlice({
  name: 'reflect',
  initialState,
  reducers: {
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    setReflections: (state, action: PayloadAction<Reflection[]>) => {
      state.reflections = action.payload;
    },
    addReflections: (state, action: PayloadAction<Reflection[]>) => {
      state.reflections.push(...action.payload);
    },
    setCurrentReflection: (state, action: PayloadAction<Reflection | null>) => {
      state.currentReflection = action.payload;
    },
    setCurrentResponse: (state, action: PayloadAction<any>) => {
      state.currentResponse = action.payload;
    },
    setShowReflectionResult: (state, action: PayloadAction<boolean>) => {
      state.showReflectionResult = action.payload;
    },
    setCurrentPage: (state, action: PayloadAction<number>) => {
      state.currentPage = action.payload;
    },
    setHasMoreReflections: (state, action: PayloadAction<boolean>) => {
      state.hasMoreReflections = action.payload;
    },
    addReflection: (state, action: PayloadAction<Reflection>) => {
      state.reflections.unshift(action.payload);
    },
    removeReflection: (state, action: PayloadAction<string>) => {
      state.reflections = state.reflections.filter(r => r.id !== action.payload);
    },
    resetReflectionState: (state) => {
      state.currentReflection = null;
      state.currentResponse = null;
      state.showReflectionResult = false;
    },
  },
});

export const {
  setLoading,
  setError,
  setReflections,
  addReflections,
  setCurrentReflection,
  setCurrentResponse,
  setShowReflectionResult,
  setCurrentPage,
  setHasMoreReflections,
  addReflection,
  removeReflection,
  resetReflectionState,
} = reflectSlice.actions;

export default reflectSlice.reducer;
