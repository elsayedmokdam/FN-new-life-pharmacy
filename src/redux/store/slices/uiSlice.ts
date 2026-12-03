import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface UiState {
  privacy: boolean;
  unreadNotifications: number;
  selectedBranchId: string;
  currency: string;
}

const initialState: UiState = {
  privacy: false,
  unreadNotifications: 0,
  selectedBranchId: "",
  currency: "EGP",
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    setPrivacy(state, action: PayloadAction<boolean>) {
      state.privacy = action.payload;
    },
    setUnread(state, action: PayloadAction<number>) {
      state.unreadNotifications = action.payload;
    },
    setSelectedBranchId(state, action: PayloadAction<string>) {
      state.selectedBranchId = action.payload;
    },
    setCurrency(state, action: PayloadAction<string>) {
      state.currency = action.payload;
    },
  },
});

export const { setPrivacy, setUnread, setSelectedBranchId, setCurrency } =
  uiSlice.actions;
export default uiSlice.reducer;
