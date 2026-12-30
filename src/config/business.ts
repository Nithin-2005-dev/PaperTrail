export const FIXED_TODAY = "2027-01-11";

export const SERVICE_TARGET_WORKING_DAYS = {
  POLICE_CERT: 10,
  APOSTILLE: 7,
  FINGERPRINT: 3,
} as const;

export const AT_RISK_WINDOW_WORKING_DAYS = 2;

export const PRIORITY_QUEUE_LIMIT = 10;

export type ServiceType = keyof typeof SERVICE_TARGET_WORKING_DAYS;
