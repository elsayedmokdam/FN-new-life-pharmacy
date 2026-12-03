import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type {
  BranchSummary,
  PublicUser,
  SubscriptionSummary,
} from "@/services/types/auth_interface";

export interface UserState {
  profile: PublicUser | null;
  branches: BranchSummary[];
  subscription: SubscriptionSummary | null;
}

const initialState: UserState = {
  profile: null,
  branches: [],
  subscription: null,
};

const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    setUserContext(state, action: PayloadAction<UserState>) {
      state.profile = action.payload.profile;
      state.branches = action.payload.branches;
      state.subscription = action.payload.subscription;
    },
    setProfile(state, action: PayloadAction<PublicUser | null>) {
      state.profile = action.payload;
    },
  },
});

export const { setUserContext, setProfile } = userSlice.actions;
export default userSlice.reducer;
