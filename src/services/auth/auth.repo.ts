import { loginService } from "./login.service";
import { verifyOtpService } from "./verifyOtp.service";
import { resendOtpService } from "./resendOtp.service";
import { forgotPasswordService } from "./forgotPassword.service";
import { verifyPasswordResetOtpService } from "./verifyPasswordResetOtp.service";
import { resendPasswordResetOtpService } from "./resendPasswordResetOtp.service";
import { resetPasswordService } from "./resetPassword.service";
import { logoutService } from "./logout.service";
import { meService } from "./me.service";
import { updateProfileService } from "./updateProfile.service";
import { changePasswordService } from "./changePassword.service";
import { getSessionsService } from "./getSessions.service";
import { revokeSessionService } from "./revokeSession.service";
import { getLoginHistoryService } from "./getLoginHistory.service";

export const AuthRepo = {
  login: loginService,
  verifyOtp: verifyOtpService,
  resendOtp: resendOtpService,
  forgotPassword: forgotPasswordService,
  verifyPasswordResetOtp: verifyPasswordResetOtpService,
  resendPasswordResetOtp: resendPasswordResetOtpService,
  resetPassword: resetPasswordService,
  logout: logoutService,
  me: meService,
  updateProfile: updateProfileService,
  changePassword: changePasswordService,
  getSessions: getSessionsService,
  revokeSession: revokeSessionService,
  getLoginHistory: getLoginHistoryService,
};
