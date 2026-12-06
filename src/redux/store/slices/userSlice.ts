import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type {
  BranchSummary,
  PublicUser,
  SubscriptionSummary,
  WorkspaceVisibility,
} from "@/services/types/auth_interface";
import type { PharmacyProfile } from "@/services/types/settings_interface";

export interface UserState {
  profile: PublicUser | null;
  branches: BranchSummary[];
  subscription: SubscriptionSummary | null;
  pharmacyProfile?: PharmacyProfile | null;
  workspaceVisibility?: WorkspaceVisibility | null;
}

const initialState: UserState = {
  profile: null,
  branches: [],
  subscription: null,
  pharmacyProfile: null,
  workspaceVisibility: null,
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
      if (action.payload.workspaceVisibility !== undefined) {
        state.workspaceVisibility = action.payload.workspaceVisibility;
      }
    },
    setProfile(state, action: PayloadAction<PublicUser | null>) {
      state.profile = action.payload;
    },
    setPharmacyProfile(state, action: PayloadAction<PharmacyProfile | null>) {
      state.pharmacyProfile = action.payload;
    },
    setWorkspaceVisibility(
      state,
      action: PayloadAction<WorkspaceVisibility | null>,
    ) {
      state.workspaceVisibility = action.payload;
    },
  },
});

export const {
  setUserContext,
  setProfile,
  setPharmacyProfile,
  setWorkspaceVisibility,
} = userSlice.actions;
export default userSlice.reducer;
