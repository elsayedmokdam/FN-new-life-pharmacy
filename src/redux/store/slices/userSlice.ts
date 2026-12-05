import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type {
  BranchSummary,
  PublicUser,
  SubscriptionSummary,
} from "@/services/types/auth_interface";
import type { PharmacyProfile } from "@/services/types/settings_interface";

export interface UserState {
  profile: PublicUser | null;
  branches: BranchSummary[];
  subscription: SubscriptionSummary | null;
  pharmacyProfile?: PharmacyProfile | null;
}

const initialState: UserState = {
  profile: null,
  branches: [],
  subscription: null,
  pharmacyProfile: null,
};

const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    setUserContext(state, action: PayloadAction<UserState>) {
      state.profile = action.payload.profile;
      state.branches = action.payload.branches;
      state.subscription = action.payload.subscription;
      if (action.payload.pharmacyProfile !== undefined) {
        state.pharmacyProfile = action.payload.pharmacyProfile;
      }
    },
    setProfile(state, action: PayloadAction<PublicUser | null>) {
      state.profile = action.payload;
    },
    setPharmacyProfile(state, action: PayloadAction<PharmacyProfile | null>) {
      state.pharmacyProfile = action.payload;
    },
  },
});

export const { setUserContext, setProfile, setPharmacyProfile } =
  userSlice.actions;
export default userSlice.reducer;
