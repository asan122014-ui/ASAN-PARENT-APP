// Operator approved this wording for local build review only. Public release needs review.
export const termsApproved = true;
export const termsVersion = "parent-terms-2027-01-02-refund";
export const privacyPolicyUrl = "https://privacypolicy.asanrides.com/";
export const privacyPolicyVersion = "2026-10-12";
export const legalAgreementKey = "asanrides_parent_legal_agreement";

export const parentTerms = [
  [
    "1. Eligibility and account details",
    "Users must be at least 18 years of age. Parents or legal guardians must provide accurate personal, student and contact details and keep them updated. Users must protect their account credentials and OTPs."
  ],
  [
    "2. Ride bookings and schedules",
    "Users must provide accurate pickup and drop-off locations, timings and preferred service start dates. Ride bookings are subject to driver availability and confirmation."
  ],
  [
    "3. Daily attendance and holidays",
    "Parents must update their child\u2019s attendance status for each scheduled school or tuition ride. If the child will be absent or on holiday, the parent must inform the driver through the app by the previous day. In case of an unexpected absence or emergency, the parent should notify the driver as soon as possible."
  ],
  [
    "4. Safety and responsibilities",
    "Parents must ensure that their child is ready at the agreed pickup time and that appropriate arrangements are made for receiving the child. Users must treat drivers and other passengers respectfully and promptly report safety concerns."
  ],
  [
    "5. Payments, cancellations and changes",
    "Users must review the applicable charges and service period before confirming a booking. Cancellation and refund requests are described in the separate Refund & Cancellation Policy and remain subject to applicable law. Schedule-change requests are subject to the applicable booking terms and law. Changes must be communicated in advance."
  ],
  [
    "6. Privacy Policy and personal information",
    "Information collected may include the parent\u2019s name, email and phone number; student name, age, class and school; pickup and drop-off addresses; ride schedules, attendance, payment records and device notification information. This information is used to manage accounts, coordinate transportation, process payments, provide ride updates and support users. Relevant details may be shared with authorized parties when necessary to provide the requested service.\n\nDevice permissions are requested only for relevant features. Contact information selected by the user is used for the requested booking. Users may manage permissions through their device settings and request access, correction or deletion of their personal data, subject to applicable requirements."
  ],
  [
    "7. Support and acceptance",
    "Users may report concerns through Help & Support. Nothing in these terms limits mandatory consumer rights. By selecting the agreement checkbox and continuing, users acknowledge that they have read and accepted these terms."
  ]
];

export function recordParentLegalAgreement(storage, checked, now = Date.now()) {
  if (!termsApproved || checked !== true || !Number.isFinite(now)) return false;
  storage.setItem(legalAgreementKey, JSON.stringify({
    termsVersion, privacyPolicyVersion, acceptedAt: new Date(now).toISOString(),
  }));
  return true;
}

export function hasAcceptedParentLegalAgreement(storage) {
  try {
    const agreement = JSON.parse(storage.getItem(legalAgreementKey));
    return Boolean(agreement && agreement.termsVersion === termsVersion &&
      agreement.privacyPolicyVersion === privacyPolicyVersion &&
      typeof agreement.acceptedAt === "string" && Number.isFinite(Date.parse(agreement.acceptedAt)));
  } catch { return false; }
}
