// Operator approved this wording for local build review only. Public release needs review.
export const termsApproved = true;
export const termsVersion = "parent-terms-2026-12-23-local";
export const privacyPolicyUrl = "https://privacypolicy.asanrides.com/";
export const privacyPolicyVersion = "2026-10-12";
export const legalAgreementKey = "asanrides_parent_legal_agreement";

export const parentTerms = [
  ["1. About ASAN Rides", "ASAN Rides helps parents and guardians arrange rides, communicate with transport partners, and view journey updates. Institute-managed transport is coordinated through the relevant institute."],
  ["2. Your account and child details", "Use an account you are authorized to use. Provide accurate contact, child, school, pickup and drop-off information, and keep it up to date. Only a parent or authorized guardian should provide a child's information. Do not share your password or verification codes."],
  ["3. Ride requests and confirmation", "A request is not a confirmed service. Check the driver's response, booking status, service dates and payment or eligible waiver confirmation in the app before relying on the booking. Route, distance and arrival times are estimates and may change."],
  ["4. Charges, payments and cancellations", "Review the displayed transport charge, platform fee, service dates and total before confirming. Payments are processed through the available payment provider. Eligible unpaid requests may be cancelled in the app. If payment has started, check its status before retrying or requesting cancellation. Contact support about disputes or refunds."],
  ["5. Safe and responsible use", "Parents and guardians should coordinate safe pickup and drop-off arrangements and inform the assigned driver or institute of relevant changes. Use the app for legitimate ride coordination. Do not misuse another account, submit false information or interfere with trip verification. In an emergency, contact appropriate emergency services directly."],
  ["6. Privacy and permissions", "The Privacy Policy explains what information ASAN Rides collects, how it is used, when it is shared, and your choices. Review it before continuing. Device permissions are handled separately and can be managed in device settings."],
  ["7. Support and account requests", "For booking, billing, account or privacy assistance, contact asan122014@gmail.com. Do not include verification codes, passwords or card details. Account deletion and data requests are described in the Privacy Policy."],
];

export function recordParentLegalAgreement(storage, checked, now = Date.now()) {
  if (!termsApproved || checked !== true || !Number.isFinite(now)) return false;
  storage.setItem(legalAgreementKey, JSON.stringify({
    termsVersion, privacyPolicyVersion, acceptedAt: new Date(now).toISOString(),
  }));
  return true;
}
